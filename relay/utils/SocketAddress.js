export class SocketAddress {
    static map = new Map();
    static setAddress(socket, address) {
        this.map.set(socket, address);
    }
    static getAddress(socket) {
        return this.map.get(socket) ?? 'unknown';
    }
    static cleanSocket(socket) {
        this.map.delete(socket);
    }
}
