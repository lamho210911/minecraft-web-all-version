import { RelayPacket } from './RelayPacket.js';
export class RelayPacket00Handshake extends RelayPacket {
    CONNECTION_TYPE = 0;
    CONNECTION_VERSION = 1;
    CONNECTION_CODE = '';
    constructor(connectionType, connectionVersion, connectionCode) {
        super();
        this.CONNECTION_TYPE = connectionType ?? this.CONNECTION_TYPE;
        this.CONNECTION_VERSION = connectionVersion ?? this.CONNECTION_VERSION;
        this.CONNECTION_CODE = connectionCode ?? this.CONNECTION_CODE;
    }
    read(input, o = 0) {
        this.CONNECTION_TYPE = input.readUInt8(o++);
        this.CONNECTION_VERSION = input.readUInt8(o++);
        this.CONNECTION_CODE = RelayPacket.readASCII8(input.subarray(o));
    }
    write(output, o = 0) {
        output.writeUInt8(this.CONNECTION_TYPE, o++);
        output.writeUInt8(this.CONNECTION_VERSION, o++);
        o = RelayPacket.writeASCII8(output, this.CONNECTION_CODE, o);
        return o;
    }
    packetLength() {
        return 2 + (this.CONNECTION_CODE !== '' ? 1 + this.CONNECTION_CODE.length : 0);
    }
}
