import { RelayVersion } from '../utils/RelayVersion.js';
import { RelayPacket } from './RelayPacket.js';
export class RelayPacket69Pong extends RelayPacket {
    PROTOCOL_VERSION;
    COMMENT;
    BRAND;
    constructor(protocolVersion, comment, brand) {
        super();
        if (comment !== undefined && comment.length > 255)
            comment = comment.substring(0, 256);
        this.PROTOCOL_VERSION = protocolVersion ?? RelayVersion.PROTOCOL;
        this.COMMENT = comment ?? RelayVersion.DEFAULT_COMMENT;
        this.BRAND = brand ?? RelayVersion.BRAND;
    }
    read(input, o = 0) {
        this.PROTOCOL_VERSION = input.readUInt8(o++);
        this.COMMENT = RelayPacket.readASCII8(input.subarray(o));
        o += 1 + this.COMMENT.length;
        this.BRAND = RelayPacket.readASCII8(input.subarray(o));
        o += 1 + this.BRAND.length;
    }
    write(output, o = 0) {
        output.writeUInt8(this.PROTOCOL_VERSION, o++);
        o = RelayPacket.writeASCII8(output, this.COMMENT, o);
        o = RelayPacket.writeASCII8(output, this.BRAND, o);
        return o;
    }
    packetLength() {
        return 3 + this.COMMENT.length + this.BRAND.length;
    }
}
