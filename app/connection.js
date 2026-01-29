export class PubSub {
    
    subscriptions = new Map();
    
    subscribe(eventName, callbackFunc) {
        if(!this.subscriptions.has(eventName)) {
            this.subscriptions.set(eventName, []);
        }
        this.subscriptions.get(eventName).push(callbackFunc);
    }

    publish(eventName, data) {
        const events = this.subscriptions.get(eventName);
        if(events) {
            events.forEach(callbackFunc => callbackFunc(data));
        }
    }
}

export class ServerConnection extends PubSub {

    constructor(url) {
        super();
        this.socket = new WebSocket(url);
        this.socket.onopen = () => {
            this.publish('connected');
        }
        this.socket.onmessage = (event) => {
            this.publish('data', JSON.parse(event.data));
        }
    }

    send(payload) {
        this.socket.send(JSON.stringify(payload));
    }
}