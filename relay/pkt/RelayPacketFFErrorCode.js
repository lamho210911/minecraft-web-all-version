import { RelayPacket } from './RelayPacket.js';
export class RelayPacketFFErrorCode extends RelayPacket {
    static TYPE_INTERNAL_ERROR = 0;
    static TYPE_PROTOCOL_VERSION = 1;
    static TYPE_INVALID_PACKET = 2;
    static TYPE_ILLEGAL_OPERATION = 3;
    static TYPE_CODE_LENGTH = 4;
    static TYPE_INCORRECT_CODE = 5;
    static TYPE_SERVER_DISCONNECTED = 6;
    static TYPE_UNKNOWN_CLIENT = 7;
    static PACKET_TYPES = [];
    CODE;
    DESC;
    static code2string(i) {
        return (i < 0 || i >= this.PACKET_TYPES.length) ? 'UNKNOWN' : this.PACKET_TYPES[i];
    }
    constructor(code, desc) {
        super();
        this.CODE = code ?? 0;
        this.DESC = desc ?? '';
    }
    read(input, o = 0) {
        this.CODE = input.readUInt8(o++);
        this.DESC = RelayPacket.readASCII16(input.subarray(o));
        o += 2 + this.DESC.length;
    }
    write(output, o = 0) {
        output.writeUInt8(this.CODE & 0xff, o++);
        o = RelayPacket.writeASCII16(output, this.DESC, o);
        return o;
    }
    packetLength() {
        return 3 + this.DESC.length;
    }
    static {
        this.PACKET_TYPES[0] = 'TYPE_INTERNAL_ERROR';
        this.PACKET_TYPES[1] = 'TYPE_PROTOCOL_VERSION';
        this.PACKET_TYPES[2] = 'TYPE_INVALID_PACKET';
        this.PACKET_TYPES[3] = 'TYPE_ILLEGAL_OPERATION';
        this.PACKET_TYPES[4] = 'TYPE_CODE_LENGTH';
        this.PACKET_TYPES[5] = 'TYPE_INCORRECT_CODE';
        this.PACKET_TYPES[6] = 'TYPE_SERVER_DISCONNECTED';
        this.PACKET_TYPES[7] = 'TYPE_UNKNOWN_CLIENT';
    }
}
