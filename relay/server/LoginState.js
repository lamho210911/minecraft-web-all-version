import { RelayLogger } from '../utils/RelayLogger.js';
import { SocketAddress } from '../utils/SocketAddress.js';
export var LoginState;
(function (LoginState) {
    LoginState[LoginState["INIT"] = 0] = "INIT";
    LoginState[LoginState["SENT_ICE_CANDIDATE"] = 1] = "SENT_ICE_CANDIDATE";
    LoginState[LoginState["RECIEVED_ICE_CANIDATE"] = 2] = "RECIEVED_ICE_CANIDATE";
    LoginState[LoginState["SENT_DESCRIPTION"] = 3] = "SENT_DESCRIPTION";
    LoginState[LoginState["RECIEVED_DESCRIPTION"] = 4] = "RECIEVED_DESCRIPTION";
    LoginState[LoginState["FINISHED"] = 5] = "FINISHED";
})(LoginState || (LoginState = {}));
export class LoginStateUtils {
    static assertEquals(client, state) {
        if (client.STATE !== state) {
            const msg = `client is in state ${LoginState[client.STATE]} when it was supposed to be ${LoginState[state]}`;
            client.disconnect(3, msg);
            RelayLogger.debug('[{}] [Relay -> Client]: PKT 0xFE: TYPE_INVALID_OPERATION: {}', SocketAddress.getAddress(client.SOCKET), msg);
            return false;
        }
        return true;
    }
}
