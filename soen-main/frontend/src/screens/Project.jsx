import React, { useState, useEffect, useContext, useRef } from 'react'
import { UserContext } from '../context/user.context'
import { useNavigate, useLocation } from 'react-router-dom'
import axios from '../config/axios'
import { getSocket, initializeSocket, receiveMessage, sendMessage } from '../config/socket'
import Markdown from 'markdown-to-jsx'
import hljs from 'highlight.js';
import { getWebContainer } from '../config/webcontainer';
import JSZip from 'jszip';
import { getStartCommand, buildStaticHtml, mergeFileTrees } from '../utils/filetree.utils';
import { ProjectAPI } from '../services/api.service';


function SyntaxHighlightedCode(props) {
    const ref = useRef(null)
    const [copied, setCopied] = useState(false);

    React.useEffect(() => {
        if (ref.current && props.className?.includes('lang-')) {
            hljs.highlightElement(ref.current)

            // hljs won't reprocess the element unless this attribute is removed
            ref.current.removeAttribute('data-highlighted')
        }
    }, [ props.className, props.children ])

    const isBlock = props.className?.includes('lang-');

    if (isBlock) {
        return (
            <div className="relative group my-2">
                <button 
                    onClick={() => {
                        navigator.clipboard.writeText(String(props.children));
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                    }}
                    className="absolute right-2 top-2 bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur"
                    title="Copy code"
                >
                    {copied ? <><i className="ri-check-line mr-1"></i>Copied</> : <><i className="ri-clipboard-line mr-1"></i>Copy</>}
                </button>
                <code {...props} ref={ref} className={`${props.className} block p-4 bg-slate-950 rounded-lg overflow-x-auto text-sm`} />
            </div>
        )
    }

    return <code {...props} ref={ref} className="bg-slate-800 text-indigo-300 px-1.5 py-0.5 rounded text-sm" />
}

const AiMessage = React.memo(({ message }) => {
    const messageObject = React.useMemo(() => JSON.parse(message), [message]);

    return (
        <div className='overflow-auto text-slate-200 leading-relaxed font-normal whitespace-pre-wrap'>
            <Markdown
                children={messageObject.text || ''}
                options={{
                    overrides: {
                        code: SyntaxHighlightedCode,
                    },
                }}
            />
        </div>
    );
});


const Project = () => {

    const location = useLocation()
    const navigate = useNavigate()

    const [ isSidePanelOpen, setIsSidePanelOpen ] = useState(location.state?.openCollaborators || false)
    const [ isModalOpen, setIsModalOpen ] = useState(false)
    const [ confirmDialog, setConfirmDialog ] = useState({ isOpen: false, title: "", message: "", onConfirm: null })
    const [ isAutoSaveEnabled, setIsAutoSaveEnabled ] = useState(true)
    const [ selectedUserId, setSelectedUserId ] = useState(new Set()) 
    const [ project, setProject ] = useState(location.state?.project || null)
    const [ message, setMessage ] = useState('')
    const { user } = useContext(UserContext)
    const messageBox = React.createRef()

    const [ users, setUsers ] = useState([])
    const [ messages, setMessages ] = useState([]) 
    const [ isAiTyping, setIsAiTyping ] = useState(false)
    const [ fileTree, setFileTree ] = useState({})

    useEffect(() => {
        if (!location.state?.project) {
            navigate('/');
        }
    }, [location.state, navigate]);

    const [ currentFile, setCurrentFile ] = useState(null)
    const [ openFiles, setOpenFiles ] = useState([])

    const [ webContainer, setWebContainer ] = useState(null)
    const [ iframeUrl, setIframeUrl ] = useState(null)

    const [ runProcess, setRunProcess ] = useState(null)
    const [ isRunning, setIsRunning ] = useState(false)
    const [ runError, setRunError ] = useState('')
    const [ runLogs, setRunLogs ] = useState('')
    const serverReadyListenerAdded = useRef(false)
    const terminalRef = useRef(null)



    const handleUserClick = (id) => {
        setSelectedUserId(prevSelectedUserId => {
            const newSelectedUserId = new Set(prevSelectedUserId);
            if (newSelectedUserId.has(id)) {
                newSelectedUserId.delete(id);
            } else {
                newSelectedUserId.add(id);
            }

            return newSelectedUserId;
        });


    }


    const openConfirmDialog = (title, message, onConfirm) => {
        setConfirmDialog({ isOpen: true, title, message, onConfirm });
    };

    const closeConfirmDialog = () => {
        setConfirmDialog({ ...confirmDialog, isOpen: false });
    };

    async function addCollaborators() {
        if (!location.state?.project?._id) return;
        try {
            const res = await ProjectAPI.addCollaborators(location.state.project._id, Array.from(selectedUserId));
            if(res && res.project) setProject(res.project);
            setIsModalOpen(false);
            setSelectedUserId(new Set());
        } catch (err) {
            console.error(err);
        }
    }

    async function removeCollaboratorConfirmed(userToRemoveId) {
        if (!project?._id) return;
        try {
            const res = await ProjectAPI.removeCollaborator(project._id, userToRemoveId);
            if(res && res.project) setProject(res.project);
        } catch (err) {
            console.error(err);
        }
    }

    function removeCollaborator(userToRemoveId) {
        openConfirmDialog(
            "Remove Collaborator",
            "Are you sure you want to remove this collaborator from the project?",
            () => removeCollaboratorConfirmed(userToRemoveId)
        );
    }

    const send = () => {
        if (!message.trim()) return;

        setIsAiTyping(true);
        sendMessage('project-message', {
            message,
            sender: user,
            fileTree: fileTree,
            messages: messages
        })
        setMessages(prevMessages => [ ...prevMessages, { sender: user, message } ]) // Update messages state
        setMessage("")

    }

    const highlightedEditorCode = React.useMemo(() => {
        if (!currentFile || !fileTree[currentFile]?.file?.contents) return "";
        try {
            return hljs.highlight('javascript', fileTree[currentFile].file.contents).value;
        } catch(e) {
            // fallback
            return fileTree[currentFile].file.contents.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        }
    }, [currentFile, fileTree[currentFile]?.file?.contents]);

    useEffect(() => {
        if (!project?._id) return;
        const sock = initializeSocket(project._id)
        sock.on('connect_error', (err) => {
            console.log('socket connect_error', err?.message ?? err)
        })

        if (!webContainer) {
            getWebContainer().then(container => {
                setWebContainer(container)
                console.log("container started")
            })
        }


        receiveMessage('project-message', data => {

            console.log(data)
            
            if (data.sender._id == 'ai') {
                setIsAiTyping(false);

                let parsed = null
                try {
                    parsed = JSON.parse(data.message)
                } catch (e) {
                    parsed = { text: data.message }
                }

                if (parsed?.fileTree) {
                    setFileTree((prev) => {
                        const merged = mergeFileTrees(prev, parsed.fileTree)
                        webContainer?.mount(merged)
                        saveFileTree(merged)
                        return merged
                    })
                }

                // normalize message so WriteAiMessage can always parse without huge fileTree payloads bloating React state
                const normalized = {
                    ...data,
                    message: JSON.stringify({ text: parsed?.text ?? String(data.message) })
                }

                setMessages(prevMessages => [ ...prevMessages, normalized ]) // Update messages state
            } else {


                setMessages(prevMessages => [ ...prevMessages, data ]) // Update messages state
            }
        })


        if (location.state?.project?._id) {
            axios.get(`/projects/get-project/${location.state.project._id}`).then(res => {

            console.log(res.data.project)

            setProject(res.data.project)
                setFileTree(res.data.project.fileTree || {})
            })
        }

        axios.get('/users/all').then(res => {

            setUsers(res.data.users)

        }).catch(err => {

            console.log(err)

        })

        return () => {
            const s = getSocket()
            try { s?.disconnect() } catch { }
        }
    }, [])

    useEffect(() => {
        if (!webContainer || serverReadyListenerAdded.current) return

        serverReadyListenerAdded.current = true
        webContainer.on('server-ready', (port, url) => {
            console.log("Server Ready:", port, url)
            setIframeUrl(url)
            setRunLogs(prev => prev + `\n🚀 Server is actively running! Preview URL: ${url}\n`)
        })
    }, [ webContainer ])

    useEffect(() => {
        if (terminalRef.current) {
            terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
        }
    }, [runLogs]);

    function saveFileTree(ft) {
        axios.put('/projects/update-file-tree', {
            projectId: project._id,
            fileTree: ft
        }).then(res => {
            console.log(res.data)
        }).catch(err => {
            console.log(err)
        })
    }


    // Removed appendIncomingMessage and appendOutgoingMessage functions

    function scrollToBottom() {
        if (messageBox.current) {
            messageBox.current.scrollTop = messageBox.current.scrollHeight
        }
    }

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    function deleteFileConfirmed(fileName) {
        const updatedTree = { ...fileTree };
        delete updatedTree[fileName];
        
        setFileTree(updatedTree);
        saveFileTree(updatedTree);
        
        if (currentFile === fileName) setCurrentFile(null);
        setOpenFiles(openFiles.filter(f => f !== fileName));
    }

    function deleteFile(fileName, e) {
        e.stopPropagation();
        openConfirmDialog(
            "Delete File",
            `Are you sure you want to delete ${fileName}?`,
            () => deleteFileConfirmed(fileName)
        );
    }

    const exportProject = async () => {
        const zip = new JSZip();
        
        const addFilesToZip = (tree, currentPath) => {
            Object.entries(tree).forEach(([name, node]) => {
                if (node.file) {
                     zip.file(`${currentPath}${name}`, node.file.contents || '');
                } else if (node.directory) {
                     const newPath = currentPath ? `${currentPath}${name}/` : `${name}/`;
                     addFilesToZip(node.directory, newPath);
                } else if (typeof node === 'object' && !node.file && !node.directory) {
                     const newPath = currentPath ? `${currentPath}${name}/` : `${name}/`;
                     addFilesToZip(node, newPath);
                }
            });
        };

        addFilesToZip(fileTree, '');

        const blob = await zip.generateAsync({ type: "blob" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${project.name || 'project'}.zip`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <main className="h-full w-full flex app-shell overflow-hidden">
            {/* Left Panel: Chat & Collaborators */}
            <section className="left flex flex-col h-full w-80 lg:min-w-96 border-r border-white/10 bg-slate-950/50 backdrop-blur shrink-0 relative transition-all">
                <header className="flex justify-between items-center p-4 w-full bg-transparent border-b border-white/10 z-10 shrink-0">
                    <button className="btn-ghost px-3 py-1.5" onClick={() => setIsModalOpen(true)}>
                        <i className="ri-add-line mr-1"></i>
                        Collaborator
                    </button>
                    <div className="flex items-center gap-1">
                        <button onClick={() => openConfirmDialog('Clear Chat', 'Are you sure you want to definitively clear all chat messages?', () => setMessages([]))} className="p-2 text-slate-400 hover:text-rose-400 transition" title="Clear Chat">
                            <i className="ri-delete-bin-5-line text-lg"></i>
                        </button>
                        <button onClick={() => setIsSidePanelOpen(!isSidePanelOpen)} className="p-2 text-slate-300 hover:text-white transition" title="Collaborators">
                            <i className="ri-group-line text-lg"></i>
                        </button>
                    </div>
                </header>

                <div className="conversation-area flex-grow flex flex-col h-full relative overflow-hidden">
                    <div
                        ref={messageBox}
                        className="message-box p-4 flex-grow flex flex-col gap-4 overflow-y-auto scrollbar-hide">
                        {messages.map((msg, index) => {
                            const senderId = msg?.sender?._id
                            const userId = user?._id ? String(user._id) : null
                            const isAi = senderId === 'ai'
                            const isMine = userId && senderId && String(senderId) === userId

                            return (
                                <div
                                    key={index}
                                    className={`${isAi ? 'max-w-[90%]' : 'max-w-[80%]'} ${isMine ? 'ml-auto' : ''} message flex flex-col gap-1 w-fit`}
                                >
                                    <small className="opacity-60 text-xs text-slate-300">
                                        {msg?.sender?.email ?? 'Unknown'}
                                    </small>
                                    <div className={`text-sm p-3 rounded-xl ${isMine ? 'bg-indigo-500 text-white shadow-md' : isAi ? 'bg-slate-900 border border-white/10 text-slate-100 shadow-xl' : 'bg-white/10 text-slate-100'}`}>
                                        {isAi ? <AiMessage message={msg.message} /> : <p>{msg.message}</p>}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                    {isAiTyping && (
                        <div className="px-4 pb-3">
                            <div className="flex items-center gap-2 text-xs text-indigo-400 font-medium tracking-wide">
                                <i className="ri-donut-chart-line animate-spin text-sm"></i>
                                AI is thinking...
                            </div>
                        </div>
                    )}

                    <div className="inputField w-full flex p-3 bg-slate-950 border-t border-white/10 shrink-0 shadow-[0_-10px_20px_-10px_rgba(0,0,0,0.5)]">
                        <input
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            onKeyDown={(e) => { if(e.key === 'Enter') send() }}
                            className="input flex-grow rounded-r-none border-r-0 focus:ring-0 shadow-inner" 
                            type="text" 
                            placeholder="Ask AI or type a message..." 
                            disabled={isAiTyping}
                        />
                        <button
                            onClick={send}
                            disabled={isAiTyping || !message.trim()}
                            className="btn-primary rounded-l-none px-5 disabled:bg-indigo-900">
                            <i className="ri-send-plane-fill"></i>
                        </button>
                    </div>
                </div>

                {/* Side Panel for Collaborators */}
                <div className={`sidePanel w-full h-full flex flex-col gap-2 bg-slate-950 border-r border-white/10 absolute transition-transform z-20 top-0 left-0 ${isSidePanelOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                    <header className="flex justify-between items-center p-4 bg-transparent border-b border-white/10 shrink-0">
                        <h1 className="font-semibold text-lg text-slate-100">Collaborators</h1>
                        <button onClick={() => setIsSidePanelOpen(!isSidePanelOpen)} className="p-2 text-slate-300 hover:text-white transition">
                            <i className="ri-close-line text-xl"></i>
                        </button>
                    </header>
                    <div className="users flex flex-col gap-2 p-3 overflow-y-auto">
                        {project.users && project.users.map(u => (
                            <div key={u._id} className="user cursor-pointer hover:bg-white/5 transition p-3 flex gap-3 items-center rounded-xl border border-transparent hover:border-white/10">
                                <div className="w-10 h-10 rounded-full flex items-center justify-center text-white bg-indigo-500/20 text-indigo-400 shrink-0">
                                    <i className="ri-user-line text-lg"></i>
                                </div>
                                <div className="flex flex-col min-w-0 mr-auto">
                                    <h1 className="font-medium text-sm text-slate-200 truncate">{u.email || 'No Email Available'}</h1>
                                    <span className="text-xs text-slate-400 truncate mt-0.5">ID: {u._id || u}</span>
                                </div>
                                {String(u._id || u) !== String(user?._id) && (
                                    <button onClick={() => removeCollaborator(u._id || u)} className="ml-auto p-2 text-slate-400 hover:text-rose-400 transition" title="Remove Collaborator">
                                        <i className="ri-close-line"></i>
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Right Panel: Explorer, Editor & Browser */}
            <section className="right flex-grow h-full flex flex-col md:flex-row bg-slate-900 border-l border-white/10 overflow-hidden relative">
                
                {/* File Explorer */}
                <div className="explorer h-full w-56 bg-slate-950/50 border-r border-white/10 flex flex-col shrink-0">
                    <div className="p-4 border-b border-white/10 flex justify-between items-center text-xs font-semibold uppercase tracking-wider text-slate-400 shrink-0">
                        <span>Explorer</span>
                        <button onClick={exportProject} className="hover:text-white transition" title="Export Project as ZIP">
                            <i className="ri-download-cloud-line text-lg"></i>
                        </button>
                    </div>
                    <div className="file-tree w-full overflow-y-auto flex-grow p-2 pl-0">
                        {Object.keys(fileTree).map((file, index) => (
                            <div key={index} className={`flex items-center w-full p-2 px-3 m-1 rounded-lg transition-colors text-sm ${currentFile === file ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-slate-100'}`}>
                                <button
                                    onClick={() => {
                                        setCurrentFile(file)
                                        setOpenFiles([ ...new Set([ ...openFiles, file ]) ])
                                    }}
                                    className="cursor-pointer flex-grow flex items-center gap-2 text-left shrink overflow-hidden"
                                >
                                    <i className="ri-file-text-line shrink-0"></i>
                                    <p className="truncate">{file}</p>
                                </button>
                                <button 
                                    onClick={(e) => deleteFile(file, e)}
                                    className="text-slate-500 hover:text-rose-400 p-1 rounded-md transition shrink-0 ml-1"
                                    title="Delete file"
                                >
                                    <i className="ri-delete-bin-line"></i>
                                </button>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Code Editor */}
                <div className="code-editor flex flex-col flex-grow h-full min-w-0">
                    
                    {/* Tabs & Actions */}
                    <div className="top flex justify-between w-full bg-slate-950 border-b border-white/10 shrink-0">
                        <div className="files flex overflow-x-auto scrollbar-hide">
                            {openFiles.map((file, index) => (
                                <button
                                    key={index}
                                    onClick={() => setCurrentFile(file)}
                                    className={`open-file cursor-pointer px-4 py-3 flex items-center gap-2 border-r border-white/10 text-sm whitespace-nowrap transition-colors ${currentFile === file ? 'bg-slate-900 text-slate-100 font-medium border-t-2 border-t-indigo-500' : 'bg-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200 border-t-2 border-t-transparent'}`}>
                                    <p>{file}</p>
                                    <i onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenFiles(openFiles.filter(f => f !== file));
                                        if (currentFile === file) setCurrentFile(null);
                                    }} className="ri-close-line hover:bg-white/10 rounded-md p-0.5 ml-2"></i>
                                </button>
                            ))}
                        </div>
                        <div className="actions flex items-center gap-2 p-2 px-4 shadow-sm shrink-0 overflow-x-auto">
                            <label className="flex items-center gap-2 text-sm text-slate-300 mr-2 cursor-pointer shrink-0">
                                <input 
                                    type="checkbox" 
                                    checked={isAutoSaveEnabled} 
                                    onChange={(e) => setIsAutoSaveEnabled(e.target.checked)} 
                                    className="rounded border border-white/20 bg-white/5 text-indigo-500 focus:ring-0 h-4 w-4 cursor-pointer"
                                />
                                Auto Save
                            </label>
                            <button
                                onClick={() => {
                                    saveFileTree(fileTree);
                                }}
                                className="btn-ghost flex items-center gap-2 shrink-0"
                                title="Save Project Files"
                            >
                                <i className="ri-save-3-line"></i> Save
                            </button>
                            {currentFile && fileTree[currentFile] && (
                                <button
                                    onClick={() => {
                                        const content = fileTree[currentFile]?.file?.contents || '';
                                        const blob = new Blob([content], { type: 'text/plain' });
                                        const url = URL.createObjectURL(blob);
                                        const a = document.createElement('a');
                                        a.href = url;
                                        a.download = currentFile.split('/').pop();
                                        document.body.appendChild(a);
                                        a.click();
                                        document.body.removeChild(a);
                                        URL.revokeObjectURL(url);
                                    }}
                                    className="btn-ghost flex items-center gap-2 shrink-0"
                                    title="Download Current File"
                                >
                                    <i className="ri-download-2-line"></i> Download
                                </button>
                            )}
                            {isRunning && (
                                <button
                                    onClick={() => {
                                        if (runProcess) {
                                            runProcess.kill();
                                            setRunProcess(null);
                                        }
                                        setIsRunning(false);
                                        setRunLogs(prev => prev + '\n[Process stopped by user]\n');
                                    }}
                                    className="btn-danger flex items-center gap-1 shrink-0 px-3"
                                    title="Stop Process"
                                >
                                    <i className="ri-stop-fill"></i> Stop
                                </button>
                            )}
                            {runError && (
                                <p className="text-xs text-rose-400 max-w-[200px] truncate" title={runError}>
                                    <i className="ri-error-warning-line mr-1"></i>
                                    {runError}
                                </p>
                            )}
                            <button
                                onClick={async () => {
                                    if (!webContainer) return

                                    setRunError('')
                                    setRunLogs('Starting environment...\n')
                                    setIsRunning(true)

                                    try {
                                        await webContainer.mount(fileTree)

                                        const start = getStartCommand(fileTree)
                                        if (!start) {
                                            throw new Error('No runnable entry found. Check package.json or create index.js/app.js.')
                                        }

                                        if (start.cmd === '__static__') {
                                            const html = buildStaticHtml(fileTree)
                                            if (!html) throw new Error('Missing `index.html`')

                                            const blob = new Blob([ html ], { type: 'text/html' })
                                            const url = URL.createObjectURL(blob)
                                            setIframeUrl(url)
                                            setRunLogs(prev => prev + `\nStatic HTML served successfully.\n🚀 Preview URL: ${url}\n`)
                                            setIsRunning(false)
                                            return
                                        }

                                        const hasPackageJson = Boolean(fileTree?.[ 'package.json' ]?.file?.contents)
                                        if (hasPackageJson) {
                                            setRunLogs(prev => prev + 'Running npm install...\n')
                                            const installProcess = await webContainer.spawn('npm', [ 'install' ])
                                            setRunProcess(installProcess)
                                            installProcess.output.pipeTo(new WritableStream({
                                                write(chunk) { setRunLogs(prev => (prev + chunk).slice(-50000)) }
                                            }))
                                            const installExit = await installProcess.exit
                                            if (installExit !== 0) {
                                                // If we intentionally killed it (because isRunning might be false now), we silently exit
                                                throw new Error('npm install failed or stopped')
                                            }
                                        }

                                        setRunLogs(prev => prev + `\nExecuting: ${start.cmd} ${start.args.join(' ')}...\n`)
                                        const tempRunProcess = await webContainer.spawn(start.cmd, start.args)
                                        setRunProcess(tempRunProcess)
                                        tempRunProcess.output.pipeTo(new WritableStream({
                                            write(chunk) { setRunLogs(prev => (prev + chunk).slice(-50000)) }
                                        }))
                                    } catch (e) {
                                        console.log(e)
                                        setRunError(e?.message || 'Run failed')
                                        setIsRunning(false)
                                    }
                                }}
                                disabled={!webContainer || isRunning}
                                className={(!webContainer || isRunning) ? 'btn bg-slate-800 text-slate-400 cursor-not-allowed shrink-0' : 'btn-primary shrink-0'}
                            >
                                <i className={isRunning ? 'ri-loader-4-line animate-spin' : 'ri-play-fill'}></i>
                                {isRunning ? 'Running...' : 'Run'}
                            </button>
                        </div>
                    </div>

                    {/* Editor Content */}
                    <div className="bottom flex flex-col flex-grow bg-slate-900 overflow-hidden relative">
                        {fileTree[currentFile] ? (
                            <div className="code-editor-area h-full overflow-auto bg-slate-900 w-full">
                                <pre className="hljs h-full text-sm font-mono w-full p-4 block text-slate-200">
                                    <code
                                        className="hljs h-full outline-none block w-full"
                                        contentEditable
                                        suppressContentEditableWarning
                                        onBlur={(e) => {
                                            const updatedContent = e.target.innerText;
                                            const ft = {
                                                ...fileTree,
                                                [currentFile]: {
                                                    file: {
                                                        contents: updatedContent
                                                    }
                                                }
                                            }
                                            setFileTree(ft)
                                            if (isAutoSaveEnabled) saveFileTree(ft)
                                        }}
                                        dangerouslySetInnerHTML={{ __html: highlightedEditorCode }}
                                        style={{
                                            whiteSpace: 'pre-wrap',
                                            paddingBottom: '25rem',
                                            counterSet: 'line-numbering',
                                        }}
                                    />
                                </pre>
                            </div>
                        ) : (
                            <div className="flex items-center justify-center h-full text-slate-500 flex-col gap-2">
                                <i className="ri-code-box-line text-4xl opacity-50"></i>
                                <p>Select a file to view its contents</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Browser / Terminal Preview */}
                {(iframeUrl || runLogs.length > 0 || isRunning) && webContainer && (
                    <div className="flex w-full flex-col border-t border-white/10 shrink-0 bg-slate-900 z-10 transition-all absolute bottom-0 left-0 h-[45%] shadow-[0_-10px_50px_rgba(0,0,0,0.5)]">
                        <div className="address-bar flex items-center justify-between p-2 border-b border-white/10 bg-slate-950 shrink-0">
                            <div className="flex items-center gap-2 flex-grow overflow-hidden pr-2">
                                <span className="text-slate-400 pl-2 shrink-0"><i className="ri-global-line"></i></span>
                                <input 
                                    type="text"
                                    onChange={(e) => setIframeUrl(e.target.value)}
                                    value={iframeUrl || 'http://localhost'} 
                                    disabled={!iframeUrl}
                                    className={`w-[60%] md:w-[40%] bg-white/5 border border-white/10 rounded-md text-sm text-slate-200 px-3 py-1 outline-none truncate focus:ring-1 focus:ring-indigo-500 ${!iframeUrl ? 'opacity-50' : ''}`} 
                                />
                                {iframeUrl ? (
                                    <a href={iframeUrl} target="_blank" rel="noreferrer" className="text-indigo-400 hover:text-indigo-300 bg-indigo-500/10 px-2 py-1 rounded-md text-xs font-medium transition flex items-center gap-1" title="Open in new tab">
                                        Open <i className="ri-external-link-line"></i>
                                    </a>
                                ) : (
                                    <span className="text-xs text-slate-400 bg-white/5 px-2 py-1 rounded-md border border-white/5 flex items-center">Waiting...</span>
                                )}
                            </div>
                            <button 
                                onClick={() => { 
                                    if (runProcess) {
                                        runProcess.kill();
                                        setRunProcess(null);
                                    }
                                    setIsRunning(false);
                                    setIframeUrl(null); 
                                    setRunLogs(''); 
                                    setRunError('');
                                }} 
                                className="p-1 px-2 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition shrink-0 ml-2"
                                title="Close Panel"
                            >
                                <i className="ri-close-line text-lg"></i>
                            </button>
                        </div>
                        <div className="flex flex-grow bg-slate-950 overflow-hidden relative flex-col md:flex-row">
                            <div className="bg-white border-r border-slate-700 w-full md:w-1/2 h-[50%] md:h-full shrink-0 relative flex items-center justify-center">
                                {iframeUrl ? (
                                    <iframe src={iframeUrl} className="w-full h-full border-none bg-white block"></iframe>
                                ) : (
                                    <div className="text-slate-400 flex flex-col items-center">
                                        <i className="ri-earth-line text-5xl mb-2 opacity-50"></i>
                                        <p className="font-semibold text-slate-300">Web Preview</p>
                                        <p className="text-xs text-slate-500 mt-1">Starting web server to view application...</p>
                                    </div>
                                )}
                            </div>
                            <div ref={terminalRef} className="terminal p-4 overflow-y-auto w-full text-xs font-mono text-emerald-400 h-[50%] md:h-full md:w-1/2">
                                <div className="whitespace-pre-wrap leading-relaxed break-words">{runLogs}</div>
                                {runError && (
                                    <div className="text-rose-400 mt-3 p-3 bg-rose-500/10 border border-rose-500/20 rounded-lg shadow-sm">
                                        <i className="ri-error-warning-line mr-2"></i>{runError}
                                    </div>
                                )}
                                {isRunning && <div className="text-emerald-500/50 mt-2 animate-pulse">_</div>}
                            </div>
                        </div>
                    </div>
                )}
            </section>

            {/* Add Collaborator Modal */}
            {isModalOpen && (
                <div className="modal-backdrop" onClick={() => setIsModalOpen(false)}>
                    <div className="modal bg-slate-950" onClick={e => e.stopPropagation()}>
                        <header className="flex justify-between items-start mb-5 gap-4">
                            <div>
                                <h2 className="text-xl font-bold tracking-tight text-slate-100">Add Collaborator</h2>
                                <p className="mt-1 text-sm text-slate-300">Select users to add them to this project.</p>
                            </div>
                            <button onClick={() => setIsModalOpen(false)} className="btn-ghost px-3">
                                <i className="ri-close-line"></i>
                            </button>
                        </header>
                        <div className="users-list flex flex-col gap-2 mb-6 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                            {users.filter(u => !project?.users?.some(pu => (pu._id || pu) === u._id)).length === 0 ? (
                                <div className="text-center py-6 text-slate-400 border border-white/5 bg-white/5 rounded-xl">
                                    <i className="ri-group-line text-3xl opacity-50 mb-2 block"></i>
                                    <p>No new collaborators available.</p>
                                </div>
                            ) : users.filter(u => !project?.users?.some(pu => (pu._id || pu) === u._id)).map(u => {
                                const isSelected = Array.from(selectedUserId).includes(u._id)
                                return (
                                    <div 
                                        key={u._id} 
                                        className={`user cursor-pointer rounded-xl p-3 flex gap-3 items-center transition ${isSelected ? 'bg-indigo-500/10 border border-indigo-500/30' : 'hover:bg-white/5 border border-transparent'}`} 
                                        onClick={() => handleUserClick(u._id)}
                                    >
                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 ${isSelected ? 'bg-indigo-500 text-white' : 'bg-white/5 text-slate-400'}`}>
                                            <i className="ri-user-line text-lg"></i>
                                        </div>
                                        <div className="flex flex-col min-w-0 mr-auto">
                                            <h1 className="font-medium text-sm text-slate-200 truncate">{u.email || 'No Email Available'}</h1>
                                            <span className="text-xs text-slate-400 truncate mt-0.5">ID: {u._id || u}</span>
                                        </div>
                                        {isSelected && <i className="ri-check-line ml-auto text-indigo-400 text-xl"></i>}
                                    </div>
                                )
                            })}
                        </div>
                        <div className="flex justify-end gap-3 mt-4">
                            <button onClick={() => setIsModalOpen(false)} className="btn-ghost">Cancel</button>
                            <button onClick={addCollaborators} className="btn-primary" disabled={selectedUserId.size === 0}>
                                Add Selected
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Confirm Dialog */}
            {confirmDialog.isOpen && (
                <div className="modal-backdrop z-[60]" onClick={closeConfirmDialog}>
                    <div className="modal bg-slate-950 border border-white/10" onClick={e => e.stopPropagation()}>
                        <header className="flex justify-between items-start mb-5 gap-4">
                            <div>
                                <h2 className="text-xl font-bold tracking-tight text-slate-100">{confirmDialog.title}</h2>
                                <p className="mt-1 text-sm text-slate-300">{confirmDialog.message}</p>
                            </div>
                            <button onClick={closeConfirmDialog} className="btn-ghost px-3">
                                <i className="ri-close-line"></i>
                            </button>
                        </header>
                        <div className="flex justify-end gap-3 mt-6">
                            <button onClick={closeConfirmDialog} className="btn-ghost">Cancel</button>
                            <button 
                                onClick={() => {
                                    if (confirmDialog.onConfirm) confirmDialog.onConfirm();
                                    closeConfirmDialog();
                                }} 
                                className="btn-danger"
                            >
                                Confirm
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    )
}

export default Project
