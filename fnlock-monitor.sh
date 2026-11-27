#!/bin/bash
# fnlock-monitor: publish the ASUS Fn-lock state (toggled by asus-wmi on Fn+Esc)
# to /run/fnlock/state as "0" or "1".
#
# How it works: asus-wmi tracks Fn lock internally and pushes every change to the
# firmware via asus_wmi_evaluate_method3(DEVS, 0x00100023, state). A kprobe trace
# event on that call, in a private tracing instance, tells us each new state.
# The boot-time state comes from the asus_wmi fnlock_default parameter.

set -uo pipefail
umask 022

TRACEFS=/sys/kernel/tracing
[ -e "$TRACEFS/kprobe_events" ] || TRACEFS=/sys/kernel/debug/tracing
EVENT=fnlock
INSTANCE="$TRACEFS/instances/fnlock"
STATE_DIR=/run/fnlock
STATE_FILE="$STATE_DIR/state"

DEVS=0x53564544          # WMI method "DEVS" (device set)
FNLOCK_DEVID=0x100023    # ASUS_WMI_DEVID_FNLOCK

publish() {
    printf '%s\n' "$1" > "$STATE_FILE.tmp" && mv -f "$STATE_FILE.tmp" "$STATE_FILE"
}

remove_tracing() {
    exec 3<&- 2>/dev/null
    [ -e "$INSTANCE/events/kprobes/$EVENT/enable" ] &&
        echo 0 > "$INSTANCE/events/kprobes/$EVENT/enable"
    [ -d "$INSTANCE" ] && rmdir "$INSTANCE"
    grep -q "kprobes/$EVENT " "$TRACEFS/kprobe_events" 2>/dev/null &&
        echo "-:kprobes/$EVENT" >> "$TRACEFS/kprobe_events"
    return 0
}

cleanup() {
    remove_tracing 2>/dev/null
    rm -f "$STATE_FILE" "$STATE_FILE.tmp"
}

mkdir -p "$STATE_DIR"

# Leftovers from a previous run that didn't exit cleanly
remove_tracing 2>/dev/null

trap cleanup EXIT
trap 'exit 0' INT TERM

# Initial state: what asus-wmi applied when it loaded
case "$(cat /sys/module/asus_wmi/parameters/fnlock_default 2>/dev/null)" in
    Y|1) publish 1 ;;
    N|0) publish 0 ;;
    *)   publish unknown ;;
esac

if ! echo "p:kprobes/$EVENT asus_wmi_evaluate_method3 id=%di:u32 dev=%si:u32 val=%dx:u32" \
        >> "$TRACEFS/kprobe_events"; then
    echo "fnlock-monitor: cannot probe asus_wmi_evaluate_method3 (is asus_wmi loaded?)" >&2
    exit 1
fi

mkdir "$INSTANCE" || exit 1
echo "id == $DEVS && dev == $FNLOCK_DEVID" > "$INSTANCE/events/kprobes/$EVENT/filter" || exit 1
echo 1 > "$INSTANCE/events/kprobes/$EVENT/enable" || exit 1

exec 3< "$INSTANCE/trace_pipe"
while read -r line <&3; do
    val=${line##*val=}
    val=${val%% *}
    case "$val" in
        0|1) publish "$val" ;;
    esac
done
