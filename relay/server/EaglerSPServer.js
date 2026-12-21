import WebSocket from 'ws';
import { RelayLogger } from '../utils/RelayLogger.js';
import { LoginState, LoginStateUtils } from './LoginState.js';
import { RelayPacket } from '../pkt/RelayPacket.js';
import { RelayPacket02NewClient } from '../pkt/RelayPacket02NewClient.js';
import { RelayPacket03ICECandidate } from '../pkt/RelayPacket03ICECandidate.js';
import { RelayPacket04Description } from '../pkt/RelayPacket04Description.js';
import { RelayPacket05ClientSuccess } from '../pkt/RelayPacket05ClientSuccess.js';
import { RelayPacket06ClientFailure } from '../pkt/RelayPacket06ClientFailure.js';
import { RelayPacketFEDisconnectClient } from '../pkt/RelayPacketFEDisconnectClient.js';
import { RelayPacketFFErrorCode } from '../pkt/RelayPacketFFErrorCode.js';
import { SocketAddress } from '../utils/SocketAddress.js';
export class EaglerSPServer {
    SOCKET;
    CODE;
    CLIENTS;
    SERVER_NAME;
    SERVER_ADDRESS;
    SERVER_HIDDEN;
    constructor(socket, code, serverName, serverAddress) {
        this.SOCKET = socket;
        this.CODE = code;
        this.CLIENTS = new Map();
        if (serverName.endsWith(';1')) {
            this.SERVER_HIDDEN = true;
            serverName = serverName.substring(0, serverName.length - 2);
        }
        else if (serverName.endsWith(';0')) {
            this.SERVER_HIDDEN = false;
            serverName = serverName.substring(0, serverName.length - 2);
        }
        else {
            this.SERVER_HIDDEN = false;
        }
        this.SERVER_NAME = serverName;
        this.SERVER_ADDRESS = serverAddress;
    }
    send(packet) {
        if (this.SOCKET.readyState === WebSocket.OPEN) {
            try {
                this.SOCKET.send(RelayPacket.writePacket(packet));
            }
            catch (e) {
                RelayLogger.debug('Error sending data to {}', this.SERVER_ADDRESS);
                if (e instanceof Error)
                    RelayLogger.debug(e.stack);
                try {
                    this.SOCKET.send(RelayPacket.writePacket(new RelayPacketFFErrorCode(0, 'Internal Server Error')));
                }
                catch { }
                this.SOCKET.close();
            }
        }
        else {
            RelayLogger.debug('WARNING: Tried to send data to {} after the connection closed.', this.SERVER_ADDRESS);
        }
    }
    handle(_packet) {
        if (_packet instanceof RelayPacket03ICECandidate) {
            const packet = _packet;
            const cl = this.CLIENTS.get(packet.PEER_ID);
            if (cl != null) {
                if (LoginStateUtils.assertEquals(cl, LoginState.SENT_ICE_CANDIDATE)) {
                    cl.STATE = LoginState.RECIEVED_ICE_CANIDATE;
                    cl.handleServerICECandidate(packet);
                    RelayLogger.debug('[{}] [Server -> Relay -> Client]: PKT 0x03: ICECandidate', SocketAddress.getAddress(cl.SOCKET));
                }
            }
            else {
                this.SOCKET.send(RelayPacket.writePacket(new RelayPacketFFErrorCode(7, `Unknown Client ID: ${packet.PEER_ID}`)));
            }
            return true;
        }
        else if (_packet instanceof RelayPacket04Description) {
            const packet = _packet;
            const cl = this.CLIENTS.get(packet.PEER_ID);
            if (cl != null) {
                if (LoginStateUtils.assertEquals(cl, LoginState.SENT_DESCRIPTION)) {
                    cl.STATE = LoginState.RECIEVED_DESCRIPTION;
                    cl.handleServerDescription(packet);
                    RelayLogger.debug('[{}] [Server -> Relay -> Client]: PKT 0x04: Description', SocketAddress.getAddress(cl.SOCKET));
                }
            }
            else {
                this.SOCKET.send(RelayPacket.writePacket(new RelayPacketFFErrorCode(7, `Unknown Client ID: ${packet.PEER_ID}`)));
            }
            return true;
        }
        else if (_packet instanceof RelayPacketFEDisconnectClient) {
            const packet = _packet;
            const cl = this.CLIENTS.get(packet.CLIENT_ID);
            if (cl != null) {
                cl.handleServerDisconnectClient(packet);
                RelayLogger.debug('[{}] [Server -> Relay -> Client]: PKT 0xFE: Disconnect: {}: {}', SocketAddress.getAddress(cl.SOCKET), packet.CODE, packet.REASON);
            }
            else {
                this.SOCKET.send(RelayPacket.writePacket(new RelayPacketFFErrorCode(7, `Unknown Client ID: ${packet.CLIENT_ID}`)));
            }
            return true;
        }
        else {
            return false;
        }
    }
    handleNewClient(client) {
        this.CLIENTS.set(client.ID, client);
        this.send(new RelayPacket02NewClient(client.ID));
        RelayLogger.debug('[{}] [Relay -> Server]: PKT 0x02: Notify server of the client, id: {}', this.SERVER_ADDRESS, client.ID);
    }
    handleClientDisconnect(client) {
        this.CLIENTS.delete(client.ID);
        if (!client.SERVER_NOTIFIED_OF_CLOSE) {
            this.send(new RelayPacketFEDisconnectClient(client.ID, 255, 'End of stream'));
            client.SERVER_NOTIFIED_OF_CLOSE = true;
        }
    }
    handleClientICECandidate(client, packet) {
        this.send(new RelayPacket03ICECandidate(client.ID, packet.CANDIDATE));
    }
    handleClientDescription(client, packet) {
        this.send(new RelayPacket04Description(client.ID, packet.DESCRIPTION));
    }
    handleClientSuccess(client, _packet) {
        this.send(new RelayPacket05ClientSuccess(client.ID));
    }
    handleClientFailure(client, _packet) {
        this.send(new RelayPacket06ClientFailure(client.ID));
    }
}
