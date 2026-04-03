import React, { useContext } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserContext } from '../context/user.context'

const Navbar = () => {
    const { user, setUser } = useContext(UserContext)
    const navigate = useNavigate()

    const handleLogout = () => {
        localStorage.removeItem('token')
        setUser(null)
        navigate('/login')
    }

    const handleSwitchEmail = () => {
        // Switch email function - for now, same as logout which redirects to login. 
        // User requested "logout and switch email by user"
        localStorage.removeItem('token')
        setUser(null)
        navigate('/login')
    }

    return (
        <nav className="bg-slate-950 border-b border-white/10 p-4 px-6 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-6">
                <Link to="/" className="text-xl font-bold tracking-tighter text-white">
                    <i className="ri-code-box-fill text-indigo-500 mr-2"></i>SOEN
                </Link>
                <Link to="/" className="text-sm font-medium text-slate-300 hover:text-white transition">Home</Link>
            </div>
            
            <div className="flex items-center gap-4">
                {user ? (
                    <>
                        <div className="hidden sm:flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-200">
                            <i className="ri-user-3-line"></i>
                            <span className="truncate max-w-48">{user.email}</span>
                        </div>
                        <button onClick={handleSwitchEmail} className="btn-ghost text-xs py-1.5 px-3" title="Switch Account">
                            <i className="ri-user-shared-line mr-1"></i> Switch Email
                        </button>
                        <button onClick={handleLogout} className="btn-primary text-xs py-1.5 px-3">
                            <i className="ri-logout-box-line mr-1"></i> Logout
                        </button>
                    </>
                ) : (
                    <>
                        <Link to="/login" className="btn-ghost text-xs py-1.5 px-4 font-semibold">Login</Link>
                        <Link to="/register" className="btn-primary text-xs py-1.5 px-4 font-semibold">Register</Link>
                    </>
                )}
            </div>
        </nav>
    )
}

export default Navbar
