import React, { useContext, useState, useEffect } from 'react'
import { UserContext } from '../context/user.context'
import axios from "../config/axios"
import { useNavigate } from 'react-router-dom'
import JSZip from 'jszip'

const Home = () => {

    const { user } = useContext(UserContext)
    const [ isModalOpen, setIsModalOpen ] = useState(false)
    const [ collaboratorsModalProject, setCollaboratorsModalProject ] = useState(null)
    const [ projectName, setProjectName ] = useState('')
    const [ project, setProject ] = useState([])

    const navigate = useNavigate()

    function createProject(e) {
        e.preventDefault()
        console.log({ projectName })

        axios.post('/projects/create', {
            name: projectName,
        })
            .then((res) => {
                console.log(res)
                setIsModalOpen(false)
                setProjectName('')
                return axios.get('/projects/all')
            })
            .then((res) => {
                if (res?.data?.projects) setProject(res.data.projects)
            })
            .catch((error) => {
                console.log(error)
            })
    }

    function deleteProject(projectId, e) {
        e.stopPropagation();
        if(!window.confirm("Are you sure you want to delete this project?")) return;

        axios.delete(`/projects/delete/${projectId}`)
            .then(() => {
                setProject(prev => prev.filter(p => p._id !== projectId));
            })
            .catch(err => {
                console.log(err?.response?.data ?? err.message);
            });
    }

    const exportProject = async (projectData, e) => {
        e.stopPropagation();
        
        const fileTree = projectData.fileTree || {};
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
        a.download = `${projectData.name || 'project'}.zip`;
        a.click();
        URL.revokeObjectURL(url);
    };

    useEffect(() => {
        axios.get('/projects/all').then((res) => {
            setProject(res.data.projects)

        }).catch(err => {
            console.log(err)
        })

    }, [])

    return (
        <main className="app-shell">
            <div className="mx-auto max-w-6xl p-6">
                <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <p className="badge mb-3">Workspace</p>
                        <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
                        <p className="mt-1 text-sm text-slate-300">
                            Create a project, add collaborators, and start building.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="hidden sm:flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200">
                            <i className="ri-user-3-line"></i>
                            <span className="truncate max-w-64">{user?.email ?? 'Signed in'}</span>
                        </div>
                        <button
                            onClick={() => setIsModalOpen(true)}
                            className="btn-primary"
                        >
                            <i className="ri-add-line"></i>
                            New project
                        </button>
                    </div>
                </header>

                <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {project.map((project) => (
                        <div
                            key={project._id}
                            onClick={() => {
                                navigate(`/project`, {
                                    state: { project }
                                })
                            }}
                            className="card card-hover text-left p-5 cursor-pointer block"
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h2 className="text-lg font-semibold capitalize">{project.name}</h2>
                                    <p className="mt-1 text-sm text-slate-300">Open the editor & chat.</p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button 
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            axios.get(`/projects/get-project/${project._id}`).then(res => {
                                                setCollaboratorsModalProject(res.data.project);
                                            }).catch(err => {
                                                console.log(err);
                                                setCollaboratorsModalProject(project);
                                            });
                                        }}
                                        className="badge hover:bg-indigo-500/20 hover:text-indigo-300 hover:border-indigo-500/50 transition cursor-pointer"
                                        title="View Collaborators"
                                    >
                                        <i className="ri-group-line mr-1"></i>
                                        {project.users.length}
                                    </button>
                                    <button 
                                        onClick={(e) => exportProject(project, e)} 
                                        className="p-1.5 text-indigo-400 hover:text-indigo-300 hover:bg-indigo-400/10 rounded-lg transition"
                                        title="Export Project"
                                    >
                                        <i className="ri-download-cloud-line"></i>
                                    </button>
                                    <button 
                                        onClick={(e) => deleteProject(project._id, e)} 
                                        className="p-1.5 text-rose-400 hover:text-rose-300 hover:bg-rose-400/10 rounded-lg transition"
                                        title="Delete Project"
                                    >
                                        <i className="ri-delete-bin-line"></i>
                                    </button>
                                </div>
                            </div>
                            <div className="mt-4 flex items-center justify-between text-sm text-slate-300">
                                <span className="inline-flex items-center gap-2">
                                    <i className="ri-user-line"></i>
                                    Collaborators
                                </span>
                                <span className="inline-flex items-center gap-2 font-semibold text-indigo-200">
                                    Open
                                    <i className="ri-arrow-right-line"></i>
                                </span>
                            </div>
                        </div>
                    ))}
                </section>

            </div>

            {isModalOpen && (
                <div className="modal-backdrop" onMouseDown={() => setIsModalOpen(false)}>
                    <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
                        <div className="mb-5 flex items-start justify-between gap-4">
                            <div>
                                <h2 className="text-xl font-bold tracking-tight">Create new project</h2>
                                <p className="mt-1 text-sm text-slate-300">Give it a simple name. You can rename later.</p>
                            </div>
                            <button className="btn-ghost px-3" onClick={() => setIsModalOpen(false)} type="button" aria-label="Close">
                                <i className="ri-close-line"></i>
                            </button>
                        </div>
                        <form onSubmit={createProject}>
                            <div className="mb-5">
                                <label className="label">Project name</label>
                                <input
                                    onChange={(e) => setProjectName(e.target.value)}
                                    value={projectName}
                                    type="text"
                                    className="input"
                                    placeholder="e.g. landing page, api, todo app"
                                    required
                                    autoFocus
                                />
                            </div>
                            <div className="flex justify-end gap-3">
                                <button type="button" className="btn-ghost" onClick={() => setIsModalOpen(false)}>Cancel</button>
                                <button type="submit" className="btn-primary">Create</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {collaboratorsModalProject && (
                <div className="modal-backdrop" onMouseDown={() => setCollaboratorsModalProject(null)}>
                    <div className="modal bg-slate-950" onMouseDown={(e) => e.stopPropagation()}>
                        <div className="mb-5 flex items-start justify-between gap-4">
                            <div>
                                <h2 className="text-xl font-bold tracking-tight capitalize">{collaboratorsModalProject.name} Collaborators</h2>
                                <p className="mt-1 text-sm text-slate-300">People who have access to this project.</p>
                            </div>
                            <button className="btn-ghost px-3" onClick={() => setCollaboratorsModalProject(null)} type="button" aria-label="Close">
                                <i className="ri-close-line"></i>
                            </button>
                        </div>
                        <div className="users-list flex flex-col gap-2 max-h-64 overflow-y-auto pr-2">
                            {collaboratorsModalProject.users.map(u => (
                                <div key={u._id || u} className="user rounded-xl p-3 flex gap-3 items-center border border-white/5 bg-white/5">
                                    <div className="w-10 h-10 rounded-full flex items-center justify-center bg-white/5 text-slate-400 shrink-0">
                                        <i className="ri-user-line text-lg"></i>
                                    </div>
                                    <div className="flex flex-col min-w-0">
                                        <h1 className="font-medium text-sm text-slate-200 truncate">{u.email || 'No Email Available'}</h1>
                                        <span className="text-xs text-slate-400 truncate mt-0.5">ID: {u._id || u}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="flex justify-end gap-3 mt-4">
                            <button type="button" className="btn-ghost" onClick={() => setCollaboratorsModalProject(null)}>Close</button>
                        </div>
                    </div>
                </div>
            )}


        </main>
    )
}

export default Home