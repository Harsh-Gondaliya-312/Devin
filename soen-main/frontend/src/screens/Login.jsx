import React, { useState, useContext, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from '../config/axios'
import { UserContext } from '../context/user.context'

const Login = () => {


    const [ email, setEmail ] = useState('')
    const [ password, setPassword ] = useState('')

    const { user, setUser } = useContext(UserContext)

    const navigate = useNavigate()

    useEffect(() => {
        if (user || localStorage.getItem('token')) {
            navigate('/')
        }
    }, [user, navigate])

    function submitHandler(e) {

        e.preventDefault()

        axios.post('/users/login', {
            email,
            password
        }).then((res) => {
            console.log(res.data)

            localStorage.setItem('token', res.data.token)
            setUser(res.data.user)

            navigate('/')
        }).catch((err) => {
            console.log(err.response?.data ?? err.message)
        })
    }

    return (
        <div className="app-shell flex items-center justify-center p-6">
            <div className="card w-full max-w-md p-8">
                <div className="mb-6">
                    <p className="badge mb-3">Welcome back</p>
                    <h2 className="text-2xl font-bold tracking-tight">Login</h2>
                    <p className="mt-1 text-sm text-slate-300">Sign in to continue to your projects.</p>
                </div>
                <form
                    onSubmit={submitHandler}
                >
                    <div className="mb-4">
                        <label className="label" htmlFor="email">Email</label>
                        <input

                            onChange={(e) => setEmail(e.target.value)}
                            type="email"
                            id="email"
                            className="input"
                            placeholder="you@example.com"
                        />
                    </div>
                    <div className="mb-6">
                        <label className="label" htmlFor="password">Password</label>
                        <input
                            onChange={(e) => setPassword(e.target.value)}
                            type="password"
                            id="password"
                            className="input"
                            placeholder="••••••••"
                        />
                    </div>
                    <button
                        type="submit"
                        className="btn-primary w-full py-3"
                    >
                        <i className="ri-login-box-line"></i>
                        Login
                    </button>
                </form>
                <p className="mt-5 text-sm text-slate-300">
                    Don't have an account?{' '}
                    <Link to="/register" className="font-semibold text-indigo-300 hover:text-indigo-200">Create one</Link>
                </p>
            </div>
        </div>
    )
}

export default Login