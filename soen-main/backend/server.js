import 'dotenv/config';
import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
import http from 'http';
import app from './app.js';
import connect from './db/db.js';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import projectModel from './models/project.model.js';
import { generateResult } from './services/ai.service.js';

const port = process.env.PORT || 3000;



const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: '*'
    }
});


io.use(async (socket, next) => {

    try {

        const authHeader = socket.handshake.headers.authorization;
        const bearer = authHeader?.startsWith('Bearer ')
            ? authHeader.slice(7)
            : authHeader?.split(' ')[ 1 ];
        const token = socket.handshake.auth?.token || bearer;
        const projectId = socket.handshake.query.projectId;

        if (!mongoose.Types.ObjectId.isValid(projectId)) {
            return next(new Error('Invalid projectId'));
        }


        socket.project = await projectModel.findById(projectId);
        if (!socket.project) {
            return next(new Error('Project not found'));
        }


        if (!token) {
            return next(new Error('Authentication error'))
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (!decoded) {
            return next(new Error('Authentication error'))
        }


        socket.user = decoded;

        next();

    } catch (error) {
        next(error)
    }

})


io.on('connection', socket => {
    socket.roomId = socket.project._id.toString()


    console.log('a user connected');



    socket.join(socket.roomId);

    socket.on('project-message', async data => {

        const message = data?.message;
        if (typeof message !== 'string') return;

        socket.broadcast.to(socket.roomId).emit('project-message', data)

        // Generate AI response for every message
        const prompt = message;
        
        let historyString = '';
        if (Array.isArray(data.messages) && data.messages.length > 0) {
            const recentMessages = data.messages.slice(-5);
            historyString = "Recent Chat History:\n" + recentMessages.map(m => {
                let msgText = m.message;
                if (m.sender?._id === 'ai') {
                    try { msgText = JSON.parse(m.message).text; } catch(e) {}
                }
                return `${m.sender?._id === 'ai' ? 'AI' : 'User'}: ${msgText}`
            }).join('\n') + '\n\n';
        }

        const contextPrompt = data.fileTree 
            ? `Current fileTree (Existing Code state):\n${JSON.stringify(data.fileTree)}\n\n${historyString}User Request: ${prompt}`
            : `${historyString}User Request: ${prompt}`;

        console.log(`Generating AI response for room: ${socket.roomId}...`);
        try {
            const result = await generateResult(contextPrompt);
            console.log(`AI response generated successfully for room: ${socket.roomId}`);

            io.to(socket.roomId).emit('project-message', {
                message: result,
                sender: {
                    _id: 'ai',
                    email: 'AI'
                }
            })
        } catch (err) {
            console.error("AI Error:", err);
            io.to(socket.roomId).emit('project-message', {
                message: JSON.stringify({
                    text: `AI error: ${err?.message || 'Failed to generate response'}`,
                }),
                sender: {
                    _id: 'ai',
                    email: 'AI'
                }
            })
        }


    })

    socket.on('disconnect', () => {
        console.log('user disconnected');
        socket.leave(socket.roomId)
    });
});




connect().then(() => {
    server.listen(port, () => {
        console.log(`Server is running on port ${port}`);
    })
});