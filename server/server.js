const ws = require('ws');
const redis = require('redis');


class SessionTracker {
    
    constructor() {
        this.client = redis.createClient();
        this.client.connect()
            .catch(error => console.error("Redis error: ", error));
        this.activeSession = new Map(); //in the local memory we will have userId mapped to a socket
    }

    async createSession(userId, avatar, socket) {
        this.activeSession.set(userId, { socket, avatar} );
        await this.client.set(`session:${userId}`, 'active');
        console.log(`Session created for user: ${userId}`);
        this.broadcastUserList();
    }

    async endSession(userId) {
        this.activeSession.delete(userId);
        await this.client.del(`session:${userId}`);
        console.log(`Session ended for user: ${userId}`);
        this.broadcastUserList();
    }

    broadcastUserList() {
        const onlineUsers = Array.from(this.activeSession.entries()).map(([name, data]) => {
            return { name: name, avatar: data.avatar };
        });
        const payload = JSON.stringify({ type: 'user_list', users: onlineUsers});

        this.activeSession.forEach((sessionData) => {
            if(sessionData.socket.readyState === ws.OPEN) {
                sessionData.socket.send(payload);
            }
        })
    }

    getSocketByUserId(userId) {
        const session = this.activeSession.get(userId);
        return session ? session.socket : null;
    }
}

class MessageRouter {

    constructor(tracker) {
        this.tracker = tracker;
        this.redis = tracker.client;
    }

    async handle(socket, rawData) {
        const data = JSON.parse(rawData);
        const {type, userId, targetId, message} = data;

        if(type === 'login') {
            socket.userId = userId;
            await this.tracker.createSession(userId, data.avatar, socket);

            const history = await this.redis.lRange('global_chat_history', 0, -1); 
            socket.send(JSON.stringify({
                type: 'history',
                messages: history.map(message => JSON.parse(message))
            }))
        }
        else if(type === 'private_msg') {
            const messagePayload = { from: userId, targetId: targetId, text: message, timestamp: Date.now() };

            await this.redis.rPush('global_chat_history', JSON.stringify(messagePayload));

            const recipient = this.tracker.getSocketByUserId(targetId);
            if(recipient && recipient.readyState === ws.OPEN) {
                recipient.send(JSON.stringify({ type: 'data', ...messagePayload}));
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