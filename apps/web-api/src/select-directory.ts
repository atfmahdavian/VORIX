import { spawn } from "node:child_process";
import { platform } from "node:os";

function run(command: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(stderr.trim() || `exit ${code}`));
    });
  });
}

/** Local OS folder picker for the web-api process (same machine as the browser). */
export async function selectDirectory(title?: string | null): Promise<string | null> {
  const prompt = title?.trim() || "Select a folder";
  const os = platform();

  try {
    if (os === "darwin") {
      const escaped = prompt.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
      const script = `try
  POSIX path of (choose folder with prompt "${escaped}")
on error
  return ""
end try`;
      const out = await run("osascript", ["-e", script]);
      return out ? out.replace(/\/$/, "") : null;
    }

    if (os === "win32") {
      const ps = [
        "Add-Type -AssemblyName System.Windows.Forms",
        "$d = New-Object System.Windows.Forms.FolderBrowserDialog",
        `$d.Description = '${prompt.replace(/'/g, "''")}'`,
        "if ($d.ShowDialog() -eq 'OK') { Write-Output $d.SelectedPath }",
      ].join("; ");
      const out = await run("powershell", ["-NoProfile", "-Command", ps]);
      return out || null;
    }

    // Linux: try zenity, then kdialog
    try {
      const out = await run("zenity", ["--file-selection", "--directory", `--title=${prompt}`]);
      return out || null;
    } catch {
      const out = await run("kdialog", ["--getexistingdirectory", ".", prompt]);
      return out || null;
    }
  } catch {
    return null;
  }
}
