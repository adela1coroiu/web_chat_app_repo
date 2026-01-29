import { ServerConnection } from "./connection.js";

class ChatController {

    constructor(myUser, targetUser) {
        this.me = myUser;
        this.them = targetUser;

        this.connection = new ServerConnection('ws://localhost:3000');
        this.setupUI();
        this.setupNetworking();
    }

    setupNetworking() {
        this.connection.subscribe('connected', () => {
            this.connection.send({ type: 'login', userId: this.me });
        });

        this.connection.subscribe('data', (payload) => {
            this.renderMessage(payload.text, 'messageReceiver');
        });
    }

    setupUI() {
        const button = document.getElementById('sendMesssageButton');
        const input = document.querySelector('.messageInputBar');

        const sendAction = () => {
            const val = input.value;
            if(!val) 
                return;

            this.renderMessage(val, 'messageSender');
            this.connection.send({
                type: 'private_msg',
                userId: this.me,
                targetId: this.them,
                message: val
            });
            input.value = '';
        };

        button.addEventListener('click', sendAction);
        input.addEventListener('keypress', (e) => {
            if(e.key === 'Enter') {
                sendAction();
            }
        });
    }

    renderMessage(text, className) {
        const list = document.querySelector('.messagesList');
        const div = document.createElement('div');
        div.className = className;
        div.innerHTML = `<span>${text}</span>`;
        list.appendChild(div);
        list.scrollTop = list.scrollHeight;
    }
}

new ChatController('John Smith', 'Mary Jane');