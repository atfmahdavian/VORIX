use serde::Serialize;

use crate::git::parse::split_nul_utf8;

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BranchStatus {
    pub oid: Option<String>,
    pub head: Option<String>,
    pub upstream: Option<String>,
    pub ahead: u32,
    pub behind: u32,
    pub detached: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StatusEntry {
    pub kind: StatusEntryKind,
    pub xy: String,
    pub path: String,
    pub orig_path: Option<String>,
}

#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum StatusEntryKind {
    Ordinary,
    Renamed,
    Copied,
    Unmerged,
    Untracked,
    Ignored,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RepositoryStatus {
    pub branch: BranchStatus,
    pub entries: Vec<StatusEntry>,
}

/// Parse output of `git status --porcelain=v2 -z --branch`.
pub fn parse_porcelain_v2_status(stdout: &[u8]) -> RepositoryStatus {
    let records = split_nul_utf8(stdout);
    let mut status = RepositoryStatus::default();

    for record in records {
        if let Some(rest) = record.strip_prefix("# branch.") {
            parse_branch_header(rest, &mut status.branch);
            continue;
        }
        if let Some(entry) = parse_entry_line(&record) {
            status.entries.push(entry);
        }
    }

    status
}

fn parse_branch_header(rest: &str, branch: &mut BranchStatus) {
    if let Some(oid) = rest.strip_prefix("oid ") {
        branch.oid = Some(oid.trim().to_string());
        return;
    }
    if let Some(head) = rest.strip_prefix("head ") {
        let value = head.trim();
        if value == "(detached)" {
            branch.detached = true;
            branch.head = None;
        } else {
            branch.head = Some(value.to_string());
        }
        return;
    }
    if let Some(upstream) = rest.strip_prefix("upstream ") {
        let value = upstream.trim();
        if !value.is_empty() {
            branch.upstream = Some(value.to_string());
        }
        return;
    }
    if let Some(ab) = rest.strip_prefix("ab ") {
        let mut parts = ab.split_whitespace();
        if let (Some(ahead), Some(behind)) = (parts.next(), parts.next()) {
            branch.ahead = ahead.trim_start_matches('+').parse().unwrap_or(0);
            branch.behind = behind.trim_start_matches('-').parse().unwrap_or(0);
        }
    }
}

fn parse_entry_line(record: &str) -> Option<StatusEntry> {
    let kind_char = record.as_bytes().first().copied()?;
    match kind_char {
        b'1' => parse_ordinary(record),
        b'2' => {
            let kind = if record.contains('\t') {
                if record.contains(" C") {
                    StatusEntryKind::Copied
                } else {
                    StatusEntryKind::Renamed
                }
            } else {
                StatusEntryKind::Renamed
            };
            parse_rename_copy(record, kind)
        }
        b'3' => parse_unmerged(record),
        b'u' => parse_ordinary_with_kind(record, StatusEntryKind::Untracked),
        b'!' => parse_ordinary_with_kind(record, StatusEntryKind::Ignored),
        b'?' => parse_untracked_short(record),
        _ => None,
    }
}

fn parse_ordinary(record: &str) -> Option<StatusEntry> {
    // 1 <XY> <sub> <mH> <mI> <mW> <h1> <h2> <path>
    let mut fields = record.splitn(9, ' ');
    fields.next()?; // kind
    let xy = fields.next()?.to_string();
    for _ in 0..6 {
        fields.next()?;
    }
    let path = fields.next()?.to_string();
    Some(StatusEntry {
        kind: StatusEntryKind::Ordinary,
        xy,
        path,
        orig_path: None,
    })
}

fn parse_ordinary_with_kind(record: &str, kind: StatusEntryKind) -> Option<StatusEntry> {
    let mut fields = record.splitn(3, ' ');
    fields.next()?;
    let xy = fields.next().unwrap_or("??").to_string();
    let path = fields.next()?.to_string();
    Some(StatusEntry {
        kind,
        xy,
        path,
        orig_path: None,
    })
}

fn parse_rename_copy(record: &str, kind: StatusEntryKind) -> Option<StatusEntry> {
    // 2 <XY> <sub> <mH> <mI> <mW> <h1> <h2> <X><score> <path>\t<orig>
    let tab_idx = record.find('\t')?;
    let head = &record[..tab_idx];
    let orig_path = record[tab_idx + 1..].to_string();
    let tokens: Vec<&str> = head.split_whitespace().collect();
    if tokens.len() < 11 {
        return None;
    }
    let xy = tokens[1].to_string();
    let path = tokens[10].to_string();
    Some(StatusEntry {
        kind,
        xy,
        path,
        orig_path: Some(orig_path),
    })
}

fn parse_unmerged(record: &str) -> Option<StatusEntry> {
    // 3 <XY> <sub> <m1> <m2> <m3> <mW> <h1> <h2> <path>
    let mut fields = record.splitn(9, ' ');
    fields.next()?;
    let xy = fields.next()?.to_string();
    for _ in 0..6 {
        fields.next()?;
    }
    let path = fields.next()?.to_string();
    Some(StatusEntry {
        kind: StatusEntryKind::Unmerged,
        xy,
        path,
        orig_path: None,
    })
}

fn parse_untracked_short(record: &str) -> Option<StatusEntry> {
    let path = record.get(2..)?.trim_start();
    Some(StatusEntry {
        kind: StatusEntryKind::Untracked,
        xy: "??".into(),
        path: path.to_string(),
        orig_path: None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const FIXTURE_BRANCH: &str = "# branch.oid abc123def4567890123456789012345678901234\0\
# branch.head main\0\
# branch.upstream origin/main\0\
# branch.ab +2 -1\0";

    #[test]
    fn parses_branch_headers() {
        let status = parse_porcelain_v2_status(FIXTURE_BRANCH.as_bytes());
        assert_eq!(
            status.branch.oid.as_deref(),
            Some("abc123def4567890123456789012345678901234")
        );
        assert_eq!(status.branch.head.as_deref(), Some("main"));
        assert_eq!(status.branch.upstream.as_deref(), Some("origin/main"));
        assert_eq!(status.branch.ahead, 2);
        assert_eq!(status.branch.behind, 1);
    }

    #[test]
    fn parses_ordinary_and_untracked_entries() {
        let raw = format!(
            "{FIXTURE_BRANCH}\
1 .M N... 100644 100644 100644 1 2 README.md\0\
? new-file.txt\0"
        );
        let status = parse_porcelain_v2_status(raw.as_bytes());
        assert_eq!(status.entries.len(), 2);
        assert_eq!(status.entries[0].path, "README.md");
        assert!(matches!(status.entries[0].kind, StatusEntryKind::Ordinary));
        assert_eq!(status.entries[1].path, "new-file.txt");
        assert!(matches!(status.entries[1].kind, StatusEntryKind::Untracked));
    }

    #[test]
    fn parses_rename_entry() {
        let raw = "2 R. N... 100644 100644 100644 c7d4 1 2 R100 b.txt\ta.txt\0";
        let status = parse_porcelain_v2_status(raw.as_bytes());
        assert_eq!(status.entries.len(), 1);
        assert_eq!(status.entries[0].path, "b.txt");
        assert_eq!(status.entries[0].orig_path.as_deref(), Some("a.txt"));
    }
}
