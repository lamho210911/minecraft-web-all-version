import { RelayPacket } from './RelayPacket.js';
export class RelayPacket07LocalWorlds extends RelayPacket {
    WORLD_LIST;
    constructor(worlds) {
        super();
        this.WORLD_LIST = worlds ?? [];
    }
    read(input, o = 0) {
        const l = input.readUInt8(o++);
        if (this.WORLD_LIST === null)
            this.WORLD_LIST = new Array(0);
        else
            this.WORLD_LIST.length = 0;
        for (let i = 0; i < l; ++i) {
            const name = RelayPacket.readASCII8(input.subarray(o));
            o += 1 + name.length;
            const code = RelayPacket.readASCII8(input.subarray(o));
            o += 1 + code.length;
            this.WORLD_LIST.push(new LocalWorld(name, code));
        }
    }
    write(output, o = 0) {
        if (this.WORLD_LIST === null) {
            output.writeUInt8(0, o++);
        }
        else {
            let i = this.WORLD_LIST.length;
            if (i > 255)
                i = 255;
            output.writeUInt8(i, o++);
            for (let j = 0; j < i; ++j) {
                const w = this.WORLD_LIST[j];
                o = RelayPacket.writeASCII8(output, w.worldName, o);
                o = RelayPacket.writeASCII8(output, w.worldCode, o);
            }
        }
        return o;
    }
    packetLength() {
        let accum = 1;
        if (this.WORLD_LIST != null) {
            for (let i = 0, l = this.WORLD_LIST.length; i < l; ++i) {
                const w = this.WORLD_LIST[i];
                accum += 2 + w.worldName.length + w.worldCode.length;
            }
        }
        return accum;
    }
}
export class LocalWorld {
    worldName;
    worldCode;
    constructor(worldName, worldCode) {
        this.worldName = worldName;
        this.worldCode = worldCode;
    }
}
