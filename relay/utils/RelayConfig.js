import { promises as fs } from 'fs';
import * as path from 'path';
import { RelayVersion } from './RelayVersion.js';
import { RelayServer, RelayType } from '../pkt/RelayPacket01ICEServers.js';
const CONFIG_DEFAULT = {
    debug: false,
    server: {
        comment: RelayVersion.DEFAULT_COMMENT,
        show_local_worlds: true,
        ip_forwarding: {
            enabled: false,
            headers: ['CF-Connecting-IP', 'X-Real-IP']
        },
        origin_whitelist: {
            enabled: false,
            hostnames: ['example.com']
        }
    },
    join_codes: {
        length: 5,
        allowed_chars: 'abcdefghijklmnopqrstuvwxyz0123456789',
        mixed_case: false
    },
    relays: [
        {
            type: 'stun',
            address: 'stun.l.google.com:19302'
        },
        {
            type: 'stun',
            address: 'stun1.l.google.com:19302'
        },
        {
            type: 'stun',
            address: 'stun2.l.google.com:19302'
        },
        {
            type: 'stun',
            address: 'stun3.l.google.com:19302'
        },
        {
            type: 'stun',
            address: 'stun4.l.google.com:19302'
        }
    ],
    limits: {
        worlds_per_ip: 32,
        world_ratelimit: {
            enabled: true,
            period: 192,
            limit: 32,
            lockout_limit: 48,
            lockout_time: 600
        },
        ping_ratelimit: {
            enabled: true,
            period: 256,
            limit: 128,
            lockout_limit: 192,
            lockout_time: 300
        }
    }
};
export class RelayConfig {
    static CONFIG = {};
    static merge(a, b) {
        if (b === undefined)
            return a;
        if (Array.isArray(a))
            return (b ?? a);
        if (a !== null && typeof a === 'object' && !Array.isArray(a)) {
            const o = { ...a };
            if (b && typeof b === 'object' && !Array.isArray(b)) {
                for (const k of Object.keys(b)) {
                    const av = a[k];
                    const bv = b[k];
                    o[k] = (av && typeof av === 'object' && !Array.isArray(av) && bv && typeof bv === 'object' && !Array.isArray(bv))
                        ? RelayConfig.merge(av, bv)
                        : (bv === undefined ? av : bv);
                }
            }
            return o;
        }
        return b;
    }
    static get(p) {
        const find = (obj, path) => {
            if (!path)
                return obj;
            return path.split('.').reduce((x, k) => (x == null ? undefined : x[k]), obj);
        };
        const v = find(this.CONFIG, p);
        return v === undefined ? find(CONFIG_DEFAULT, p) : v;
    }
    static isDebug() {
        return Boolean(RelayConfig.get('debug'));
    }
    static loadConfigJSON(j) {
        this.CONFIG = this.merge(CONFIG_DEFAULT, j);
    }
    static async loadConfigFile(fp) {
        let j;
        try {
            j = JSON.parse(await fs.readFile(fp, 'utf8'));
        }
        catch {
            j = undefined;
        }
        this.loadConfigJSON(j);
        try {
            await fs.mkdir(path.dirname(fp), { recursive: true });
        }
        catch { }
        await fs.writeFile(fp, JSON.stringify(this.CONFIG, null, 2) + '\n', 'utf8');
    }
    static getRelayServers() {
        const arr = [];
        for (const server of this.get('relays'))
            arr.push(new RelayServer(server.address, server.type === 'stun' ? RelayType.NO_PASSWD : RelayType.PASSWD, server.type, server.username ?? '', server.password ?? ''));
        return arr;
    }
    static generateCode() {
        let ret = '';
        const chars = this.get('join_codes.allowed_chars');
        const mixed = this.get('join_codes.mixed_case');
        for (let i = 0; i < this.get('join_codes.length'); i++) {
            let c = chars.charAt(Math.floor(Math.random() * chars.length));
            if (mixed)
                c = Math.random() < 0.5 ? c.toLowerCase() : c.toUpperCase();
            ret += c;
        }
        return ret;
    }
    static getRealIP(req) {
        if (this.get('server.ip_forwarding.enabled')) {
            for (const header of this.get('server.ip_forwarding.headers')) {
                const rHeader = req.headers[header];
                if (rHeader !== undefined)
                    return rHeader;
            }
        }
        return req.socket.remoteAddress ?? '127.0.0.1';
    }
    static isOriginAllowed(input) {
        if (!this.get('server.origin_whitelist.enabled')) {
            return true;
        }
        else {
            const iURL = new URL(input);
            for (const hostname of this.get('server.origin_whitelist.hostnames')) {
                const hURL = new URL(hostname);
                if (hURL.hostname === iURL.hostname)
                    return true;
            }
            return false;
        }
    }
}
