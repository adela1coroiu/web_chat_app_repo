import { ServerConnection } from "./connection.js";

class ChatController {

    constructor(myUser, targetUser) {
        this.me = null;
        this.them = null;
        this.setupLogin();
        this.myAvatar = "friend1.png";
    }

    setupLogin() {
        const modal = document.getElementById('loginModal');
        const loginButton = document.getElementById('joinButton');
        const username = document.getElementById('usernameInput');
        const avatarOptions = document.querySelectorAll('.avatarIcon');

        avatarOptions.forEach(option => {
            option.onclick = () => {
                avatarOptions.forEach(img => img.classList.remove('selected'));
                option.classList.add('selected');
                this.myAvatar = option.dataset.img;
            }
        })

        loginButton.onclick = () => {
            if (username.value.trim()) {
                this.me = username.value.trim();
                modal.style.display = 'none';
                this.initConnection();
            }
        }
    }

    initConnection() {
        this.connection = new ServerConnection('ws://127.0.0.1:3000');
        this.setupUI();
        this.setupNetworking();
    }

    setupNetworking() {
        this.connection.subscribe('connected', () => {
            console.log("Connected to server successfully!");
            this.connection.send({ 
                type: 'login', 
                userId: this.me,
                avatar: this.myAvatar
            });
        });

        this.connection.subscribe('data', (payload) => {
            console.log("Packet received:", payload);

            if (payload.type === 'user_list') {
                console.log("Updating list with:", payload.users);
                this.updateFriendsList(payload.users);
            } 
            else if (payload.type === 'history') {
                const list = document.querySelector('.messagesList');
                list.innerHTML = '';
                payload.messages.forEach(m => {
                    const type = m.from === this.me ? 'messageSender' : 'messageReceiver';
                    this.renderMessage(m.text, type);
                });
            } 
            else if (payload.type === 'data' || payload.from) {
                if (payload.from === this.them) {
                    this.renderMessage(payload.text, 'messageReceiver');
                }
            }
        });
    }

    updateFriendsList(users) {
        const scrollArea = document.querySelector('.scrollArea');
        if(!scrollArea) {
            return;
        }

        scrollArea.innerHTML = '';

        users.forEach(user => {
            if(user.name === this.me) {
                return;
            }

            const div = document.createElement('div');
            div.className = 'friendCard';
            div.innerHTML = `<img src="assets/${user.avatar}" class="friendIcon" alt="user">
                            <span>${user.name}</span>`;
            
            div.onclick = () => {
                this.them = user.name;

                const chatColumn = document.querySelector('.thirdColumnChatPage');
                chatColumn.classList.add('active');
                const titleSpan = document.querySelector('.titleDock span');
                if(titleSpan) {
                    titleSpan.innerText = user.name;
                }

                const titleImg = document.querySelector('.titleDock img');
                if(titleImg) {
                    titleImg.src = `assets/${user.avatar}`;
                }
                document.querySelector('.messagesList').innerHTML = '';
            };

            scrollArea.appendChild(div);
        })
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

new ChatController();