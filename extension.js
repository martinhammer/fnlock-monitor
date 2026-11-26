import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';

const STATE_FILE = '/run/fnlock/state';

// The driver value that means "top row sends F1-F12".
// If the indicator shows the opposite of what the keys do, change this to '0'.
const FKEYS_VALUE = '1';

const LABEL_FKEYS = 'F1–F12';
const LABEL_MEDIA = 'Media';
const LABEL_UNKNOWN = 'Fn ?';

const FnLockIndicator = GObject.registerClass(
class FnLockIndicator extends PanelMenu.Button {
    _init() {
        super._init(0.0, 'Fn lock status', true);

        this._label = new St.Label({
            text: LABEL_UNKNOWN,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this.add_child(this._label);

        this._file = Gio.File.new_for_path(STATE_FILE);
        this._monitor = this._file.monitor_file(Gio.FileMonitorFlags.NONE, null);
        this._monitor.connect('changed', () => this._update());
        this._update();
    }

    _update() {
        let value = null;
        try {
            const [, bytes] = this._file.load_contents(null);
            value = new TextDecoder().decode(bytes).trim();
        } catch (e) {
            // Service not running or file not written yet
        }

        if (value === FKEYS_VALUE)
            this._label.text = LABEL_FKEYS;
        else if (value === '0' || value === '1')
            this._label.text = LABEL_MEDIA;
        else
            this._label.text = LABEL_UNKNOWN;
    }

    destroy() {
        this._monitor?.cancel();
        this._monitor = null;
        super.destroy();
    }
});

export default class FnLockStatusExtension extends Extension {
    enable() {
        this._indicator = new FnLockIndicator();
        Main.panel.addToStatusArea(this.uuid, this._indicator);
    }

    disable() {
        this._indicator?.destroy();
        this._indicator = null;
    }
}
