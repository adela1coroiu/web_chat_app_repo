const ws = require('ws');
const redis = require('redis');


class SessionTracker {
    
    constructor() {
        this.client = redis.createClient();
        this.client.connect()
            .catch(error => console.error("Redis error: ", error));
        this.activeSession = new Map(); //in the local memory we will have userId mapped to a socket
    }

    async createSession(userId, socket) {
        this.activeSession.set(userId, socket);
        await this.client.set(`session:${userId}`, 'active');
        console.log(`Session created for user: ${userId}`);
    }

    async endSession(userId) {
        this.activeSession.delete(userId);
        await this.client.del(`session:${userId}`);
        console.log(`Session ended for user: ${userId}`);
    }

    getSocketByUserId(userId) {
        return this.activeSession.get(userId);
    }
}

class MessageRouter {

    constructor(tracker) {
        this.tracker = tracker;
    }

    handle(socket, rawData) {
        const data = JSON.parse(rawData);
        const {type, userId, targetId, message} = data;

        if(type === 'login') {
            socket.userId = userId;
            this.tracker.createSession(userId, socket);
        }
        else if(type === 'private_msg') {
            const recipient = this.tracker.getSocketByUserId(targetId);
            if(recipient && recipient.readyState === ws.OPEN) {
                recipient.send(JSON.stringify({ from: userId, text: message}));
            }
        }
    }
}

const wss = new ws.Server({port: 3000});
const tracker = new SessionTracker();
const router = new MessageRouter(tracker);

wss.on('connection', (socket) => {
    socket.on('message', (data) => {
        router.handle(socket, data);
    });

    socket.on('close', () => {
        if(socket.userId) {
            tracker.endSession(socket.userId);
        }
    })
})