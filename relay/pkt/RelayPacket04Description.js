import { RelayPacket } from './RelayPacket.js';
export class RelayPacket04Description extends RelayPacket {
    PEER_ID;
    DESCRIPTION;
    constructor(peerId, desc) {
        super();
        this.PEER_ID = peerId ?? '';
        this.DESCRIPTION = (desc instanceof Buffer ? desc : RelayPacket.toASCIIBin(String(desc) ?? '')) ?? RelayPacket.toASCIIBin('');
    }
    read(input, o = 0) {
        this.PEER_ID = RelayPacket.readASCII8(input.subarray(o));
        o += 1 + this.PEER_ID.length;
        this.DESCRIPTION = RelayPacket.readBytes16(input.subarray(o));
    }
    write(output, o = 0) {
        o = RelayPacket.writeASCII8(output, this.PEER_ID, o);
        o = RelayPacket.writeBytes16(output, this.DESCRIPTION, o);
        return o;
    }
    packetLength() {
        return 1 + this.PEER_ID.length + 2 + this.DESCRIPTION.length;
    }
}
