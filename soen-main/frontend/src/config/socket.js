import { io } from 'socket.io-client';


let socketInstance = null;


export const initializeSocket = (projectId) => {

    if (socketInstance) {
        socketInstance.disconnect();
    }

    socketInstance = io(import.meta.env.VITE_API_URL?.trim(), {
        auth: {
            token: localStorage.getItem('token')
        },
        query: {
            projectId
        },
    });

    return socketInstance;

}

export const receiveMessage = (eventName, cb) => {
    socketInstance.on(eventName, cb);
}

export const sendMessage = (eventName, data) => {
    socketInstance.emit(eventName, data);
}

export const getSocket = () => socketInstance;