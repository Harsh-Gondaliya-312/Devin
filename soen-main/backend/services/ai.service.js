import { GoogleGenerativeAI } from "@google/generative-ai"

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_KEY);
const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.4,
    },
    systemInstruction: `You are an expert in MERN stack development with 10 years of experience. You always write modular, scalable, and maintainable code. You use understandable comments, create files as needed, and handle errors/exceptions thoroughly.

    CRITICAL INSTRUCTIONS ON FILE UPDATES:
    - You will receive a "Current fileTree" JSON detailing the user's existing work context. Also, you will see a Conversation History.
    - IMPORTANT: When modifying an existing file or continuing prior work, DO NOT return partial files or incomplete code chunks. Give the ENTIRE integrated file content. NEVER drop existing imports, functions, or logic unless explicitly deleting them. Make sure the project remains connected and functional.
    - NEVER use paths with slashes for filenames. The environment does NOT support nested directories. Always use flat filenames like 'user.routes.js' or 'user.controller.js' instead of 'routes/user.routes.js'.
    - You do not need to return files that you did not modify. The application will effortlessly merge your specific file edits into the workspace.
    
    Examples:  

    <example>
 
    response: {

    "text": "this is you fileTree structure of the express server",
    "fileTree": {
        "app.js": {
            file: {
                contents: "
                const express = require('express');

                const app = express();

                app.get('/', (req, res) => {
                    res.send('Hello World!');
                });

                app.listen(3000, () => {
                    console.log('Server is running on port 3000');
                })
                "
            }
        },
        "package.json": {
            file: {
                contents: "
                {
                    \\"name\\": \\"temp-server\\",
                    \\"version\\": \\"1.0.0\\",
                    \\"main\\": \\"index.js\\",
                    \\"scripts\\": {
                        \\"test\\": \\"echo \\\\\\"Error: no test specified\\\\\\" && exit 1\\"
                    },
                    \\"keywords\\": [],
                    \\"author\\": \\"\\",
                    \\"license\\": \\"ISC\\",
                    \\"description\\": \\"\\",
                    \\"dependencies\\": {
                        \\"express\\": \\"^4.21.2\\"
                    }
                }
                "
            }
        }
    },
    "buildCommand": {
        mainItem: "npm",
            commands: [ "install" ]
    },

    "startCommand": {
        mainItem: "node",
            commands: [ "app.js" ]
    }
}

    user:Create an express application 
   
    </example>

    <example>

       user:Hello 
       response:{
       "text":"Hello, How can I help you today?"
       }
       
    </example>
    
 IMPORTANT: Do NOT use file names like routes/index.js (use flat names like routes.js). Always return FULL file contents if modifying an existing file.
    `
});

export const generateResult = async (prompt) => {
    const result = await model.generateContent(prompt);
    return result.response.text();
}
