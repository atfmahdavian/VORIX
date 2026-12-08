//! NUL-delimited field splitting for Git `-z` output.

/// Split `data` on NUL bytes, dropping empty trailing segments.
pub fn split_nul_records(data: &[u8]) -> Vec<&[u8]> {
    data.split(|&b| b == b'\0')
        .filter(|chunk| !chunk.is_empty())
        .collect()
}

/// Split `data` on NUL bytes and decode each segment as UTF-8 (lossy).
pub fn split_nul_utf8(data: &[u8]) -> Vec<String> {
    split_nul_records(data)
        .into_iter()
        .map(|chunk| String::from_utf8_lossy(chunk).into_owned())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splits_nul_delimited_records() {
        let raw = b"one\0two\0three\0";
        let records = split_nul_records(raw);
        assert_eq!(records.len(), 3);
        assert_eq!(records[0], b"one");
        assert_eq!(records[2], b"three");
    }

    #[test]
    fn ignores_trailing_nul_only() {
        let raw = b"alpha\0\0";
        let records = split_nul_records(raw);
        assert_eq!(records, vec![b"alpha" as &[u8]]);
    }

    #[test]
    fn utf8_split_preserves_content() {
        let raw = "file.rs\0café\0".as_bytes();
        let records = split_nul_utf8(raw);
        assert_eq!(records, vec!["file.rs".to_string(), "café".to_string()]);
    }
}
