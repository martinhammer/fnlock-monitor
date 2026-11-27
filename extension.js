import Gio from 'gi://Gio';
import GObject from 'gi://GObject';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as QuickSettings from 'resource:///org/gnome/shell/ui/quickSettings.js';

const STATE_FILE = '/run/fnlock/state';

// The driver value that means "top row sends F1-F12".
// If the indicator shows the opposite of what the keys do, change this to '0'.
const FKEYS_VALUE = '1';

// Opacity of the top bar icon in Media mode (0-255)
const MEDIA_OPACITY = 128;

const FnLockToggle = GObject.registerClass(
class FnLockToggle extends QuickSettings.QuickToggle {
    _init(gicon) {
        super._init({
            title: 'Fn lock',
            subtitle: 'Unavailable',
            gicon,
            // Display only for now: clicking doesn't change the state
            toggleMode: false,
        });
    }
});

const FnLockIndicator = GObject.registerClass(
class FnLockIndicator extends QuickSettings.SystemIndicator {
    _init(path) {
        super._init();

        this._iconFkeys = Gio.icon_new_for_string(`${path}/icons/fnlock-fkeys-symbolic.svg`);
        this._iconMedia = Gio.icon_new_for_string(`${path}/icons/fnlock-media-symbolic.svg`);

        this._icon = this._addIndicator();
        this._icon.gicon = this._iconMedia;

        this._toggle = new FnLockToggle(this._iconMedia);
        this.quickSettingsItems.push(this._toggle);

        this._file = Gio.File.new_for_path(STATE_FILE);
        this._monitor = this._file.monitor_file(Gio.FileMonitorFlags.NONE, null);
        this._monitor.connect('changed', () => this._update());
        this._update();
    }

    _readState() {
        try {
            const [, bytes] = this._file.load_contents(null);
            return new TextDecoder().decode(bytes).trim();
        } catch (e) {
            return null; // Service not running or file not written yet
        }
    }

    _update() {
        const value = this._readState();

        if (value === FKEYS_VALUE) {
            this._show(this._iconFkeys, 255, 'F1–F12', true);
        } else if (value === '0' || value === '1') {
            this._show(this._iconMedia, MEDIA_OPACITY, 'Media keys', false);
        } else {
            this._icon.visible = false;
            this._toggle.set({gicon: this._iconMedia, subtitle: 'Unavailable', checked: false});
        }
    }

    _show(gicon, opacity, subtitle, checked) {
        this._icon.set({gicon, opacity, visible: true});
        this._toggle.set({gicon, subtitle, checked});
    }

    destroy() {
        this._monitor?.cancel();
        this._monitor = null;
        this.quickSettingsItems.forEach(item => item.destroy());
        super.destroy();
    }
});

export default class FnLockStatusExtension extends Extension {
    enable() {
        this._indicator = new FnLockIndicator(this.path);
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
    }

    disable() {
        this._indicator?.destroy();
        this._indicator = null;
    }
}
