export class RateLimiter {
    PERIOD;
    LIMIT;
    LOCKOUT_LIMIT;
    LOCKOUT_DURATION;
    LIMITERS = new Map();
    constructor(period, limit, lockoutLimit, lockoutDuration) {
        this.PERIOD = period;
        this.LIMIT = limit;
        this.LOCKOUT_LIMIT = lockoutLimit;
        this.LOCKOUT_DURATION = lockoutDuration;
    }
    limit(addr) {
        let etr = this.LIMITERS.get(addr);
        if (etr === undefined)
            this.LIMITERS.set(addr, etr = new RateLimitEntry());
        else
            etr.update(this);
        if (etr.LOCKED) {
            return RateLimit.LOCKOUT;
        }
        else {
            if (++etr.COUNT >= this.LOCKOUT_LIMIT) {
                etr.COUNT = 0;
                etr.LOCKED = true;
                etr.LOCKED_TIMER = Date.now();
                return RateLimit.LIMIT_NOW_LOCKOUT;
            }
            else {
                return etr.COUNT > this.LIMIT ? RateLimit.LIMIT : RateLimit.NONE;
            }
        }
    }
    update() {
        for (const [address, etr] of this.LIMITERS) {
            etr.update(this);
            if (!etr.LOCKED && etr.COUNT === 0)
                this.LIMITERS.delete(address);
        }
    }
    reset() {
        this.LIMITERS.clear();
    }
}
export var RateLimit;
(function (RateLimit) {
    RateLimit[RateLimit["NONE"] = 0] = "NONE";
    RateLimit[RateLimit["LIMIT"] = 1] = "LIMIT";
    RateLimit[RateLimit["LIMIT_NOW_LOCKOUT"] = 2] = "LIMIT_NOW_LOCKOUT";
    RateLimit[RateLimit["LOCKOUT"] = 3] = "LOCKOUT";
})(RateLimit || (RateLimit = {}));
class RateLimitEntry {
    TIMER = Date.now();
    COUNT = 0;
    LOCKED_TIMER = 0;
    LOCKED = false;
    update(limiter) {
        const millis = Date.now();
        if (this.LOCKED) {
            if (millis - this.LOCKED_TIMER > limiter.LOCKOUT_DURATION) {
                this.LOCKED = false;
                this.LOCKED_TIMER = 0;
                this.COUNT = 0;
                this.TIMER = millis;
            }
        }
        else {
            const p = limiter.PERIOD / limiter.LIMIT;
            if (this.COUNT > 0 && p > 0) {
                const elapsed = millis - this.TIMER;
                const tokens = Math.floor(elapsed / p);
                if (tokens > 0) {
                    this.COUNT = Math.max(0, this.COUNT - tokens);
                    this.TIMER += tokens * p;
                    if (this.TIMER > millis)
                        this.TIMER = millis;
                }
            }
            else {
                this.TIMER = millis;
            }
        }
    }
}
