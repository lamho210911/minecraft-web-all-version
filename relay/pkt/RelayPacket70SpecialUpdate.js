import { RelayPacket } from './RelayPacket.js';
export class RelayPacket70SpecialUpdate extends RelayPacket {
    static OPERATION_UPDATE_CERTIFICATE = 105;
    OPERATION;
    UPDATE_PACKET;
    constructor(operation, updatePacket) {
        super();
        this.OPERATION = operation ?? 0;
        this.UPDATE_PACKET = updatePacket ?? Buffer.alloc(0);
    }
    read(input, o = 0) {
        this.OPERATION = input.readUInt8(o++);
        this.UPDATE_PACKET = RelayPacket.readBytes16(input.subarray(o));
    }
    write(output, o = 0) {
        output.writeUInt8(this.OPERATION, o++);
        o = RelayPacket.writeBytes16(output, this.UPDATE_PACKET);
        return o;
    }
    packetLength() {
        return 3 + this.UPDATE_PACKET.length;
    }
}
