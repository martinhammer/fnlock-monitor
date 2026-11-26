# ASUS Fn Lock Status

Shows in the GNOME top bar whether the function row of an ASUS laptop sends
**F1–F12** or **media keys** (Fn lock, toggled with Fn+Esc). Tested on an ASUS
Zenbook S14 UX5406.

The kernel's `asus-wmi` driver tracks the Fn lock state but doesn't expose it.
This project has two parts:

- **`fnlock-monitor`**: a small root service that uses a kernel trace event
  (kprobe) on `asus_wmi_evaluate_method3` to catch each Fn lock change, and
  writes the state (`0` or `1`) to `/run/fnlock/state`.
- **GNOME extension**: watches that file and shows **F1–F12**, **Media**, or
  **Fn ?** (service not running) in the top bar.

No kernel module or extra packages are needed.

## Installation

Install and start the service:

```
sudo install -m 755 fnlock-monitor.sh /usr/local/sbin/fnlock-monitor
sudo install -m 644 fnlock-monitor.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now fnlock-monitor
```

Check that it works: run `cat /run/fnlock/state`, press Fn+Esc, and run it
again. The value should flip between `0` and `1`.

Install the extension:

```
D=~/.local/share/gnome-shell/extensions/asus-fnlock-status@zenbook.local
mkdir -p "$D" && cp metadata.json extension.js "$D/"
```

Log out and back in (Wayland), then enable it:

```
gnome-extensions enable asus-fnlock-status@zenbook.local
```

## Configuration

`extension.js` assumes a state of `1` means F1–F12. If the indicator shows the
opposite of what the keys do, set `FKEYS_VALUE` to `'0'`.

If your GNOME version isn't listed in `metadata.json`, add it to
`shell-version`.

## Limitations

- At startup the service assumes the boot default (`fnlock_default` module
  parameter). If the service is restarted after you have toggled Fn lock, the
  indicator may be wrong until the next Fn+Esc press.
- It depends on an internal kernel function. If a kernel update renames or
  inlines it, the service fails to start and the indicator shows **Fn ?**.
  Check with `systemctl status fnlock-monitor`.

## Uninstall

```
sudo systemctl disable --now fnlock-monitor
sudo rm /etc/systemd/system/fnlock-monitor.service /usr/local/sbin/fnlock-monitor
gnome-extensions disable asus-fnlock-status@zenbook.local
rm -r ~/.local/share/gnome-shell/extensions/asus-fnlock-status@zenbook.local
```
