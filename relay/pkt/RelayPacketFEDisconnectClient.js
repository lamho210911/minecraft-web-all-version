import { RelayPacket } from './RelayPacket.js';
export class RelayPacketFEDisconnectClient extends RelayPacket {
    static TYPE_FINISHED_SUCCESS = 0;
    static TYPE_FINISHED_FAILED = 1;
    static TYPE_TIMEOUT = 2;
    static TYPE_INVALID_OPERATION = 3;
    static TYPE_INTERNAL_ERROR = 4;
    static TYPE_SERVER_DISCONNECT = 5;
    static TYPE_UNKNOWN = 255;
    static RATELIMIT_PACKET_TOO_MANY = Buffer.from([-4, 0]);
    static RATELIMIT_PACKET_BLOCK = Buffer.from([-4, 1]);
    static RATELIMIT_PACKET_BLOCK_LOCK = Buffer.from([-4, 2]);
    static RATELIMIT_PACKET_LOCKED = Buffer.from([-4, 3]);
    CLIENT_ID;
    CODE;
    REASON;
    constructor(clientId, code, reason) {
        super();
        this.CLIENT_ID = clientId ?? '';
        this.CODE = code ?? 0;
        this.REASON = reason ?? '';
    }
    read(input, o = 0) {
        this.CLIENT_ID = RelayPacket.readASCII8(input.subarray(o));
        o += 1 + this.CLIENT_ID.length;
        this.CODE = input.readUInt8(o++);
        this.REASON = RelayPacket.readASCII16(input.subarray(o));
        o += 2 + this.REASON.length;
    }
    write(output, o = 0) {
        o = RelayPacket.writeASCII8(output, this.CLIENT_ID, o);
        output.writeUInt8(this.CODE & 0xff, o++);
        o = RelayPacket.writeASCII16(output, this.REASON, o);
        return o;
    }
    packetLength() {
        return 4 + (this.CLIENT_ID !== undefined && this.CLIENT_ID !== null && this.CLIENT_ID !== '' ? this.CLIENT_ID.length : 0) + (this.REASON !== undefined && this.REASON !== null && this.REASON !== '' ? this.REASON.length : 0);
    }
}
