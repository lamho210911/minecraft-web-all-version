import { RelayPacket } from './RelayPacket.js';
export class RelayPacket06ClientFailure extends RelayPacket {
    CLIENT_ID;
    constructor(clientId) {
        super();
        this.CLIENT_ID = clientId ?? '';
    }
    read(input, o = 0) {
        this.CLIENT_ID = RelayPacket.readASCII8(input);
    }
    write(output, o = 0) {
        return RelayPacket.writeASCII8(output, this.CLIENT_ID, o);
    }
    packetLength() {
        return 1 + this.CLIENT_ID.length;
    }
}
