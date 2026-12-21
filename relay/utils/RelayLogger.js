import chalk from 'chalk';
import { RelayConfig } from './RelayConfig.js';
export class RelayLogger {
    static format(msg, ...args) {
        let ret = msg;
        for (const arg of args)
            ret = ret.replace('{}', typeof arg === 'object' ? JSON.stringify(arg) : String(arg));
        return ret;
    }
    static print(color, level, msg, ...args) {
        console.log(`${String(chalk.gray(new Date().toLocaleTimeString()))} ${color(level.padEnd(6))} ${this.format(msg, ...args)}`);
    }
    static info(msg, ...args) {
        this.print(chalk.blue, 'INFO', msg, ...args);
    }
    static warn(msg, ...args) {
        this.print(chalk.yellow, 'WARN', msg, ...args);
    }
    static error(msg, ...args) {
        this.print(chalk.red, 'ERROR', msg, ...args);
    }
    static success(msg, ...args) {
        this.print(chalk.green, 'OK', msg, ...args);
    }
    static debug(msg, ...args) {
        if (RelayConfig.isDebug())
            this.print(chalk.magenta, 'DEBUG', msg, ...args);
    }
}
