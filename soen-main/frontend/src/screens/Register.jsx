import React, { useState, useContext, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserContext } from '../context/user.context'
import axios from '../config/axios'

const Register = () => {

    const [ email, setEmail ] = useState('')
    const [ password, setPassword ] = useState('')
    const [ registerError, setRegisterError ] = useState('')

    const { user, setUser } = useContext(UserContext)

    const navigate = useNavigate()

    useEffect(() => {
        if (user || localStorage.getItem('token')) {
            navigate('/')
        }
    }, [user, navigate])


    function submitHandler(e) {

        e.preventDefault()
        setRegisterError('')

        axios.post('/users/register', {
            email,
            password
        }).then((res) => {
            localStorage.setItem('token', res.data.token)
            setUser(res.data.user)
            navigate('/')
        }).catch((err) => {
            const data = err.response?.data
            if (data?.error) {
                setRegisterError(data.error)
            } else if (Array.isArray(data?.errors)) {
                setRegisterError(data.errors.map((e) => e.msg).join(' '))
            } else {
                setRegisterError(err.message || 'Registration failed')
            }
        })
    }


    return (
        <div className="app-shell flex items-center justify-center p-6">
            <div className="card w-full max-w-md p-8">
                <div className="mb-6">
                    <p className="badge mb-3">Get started</p>
                    <h2 className="text-2xl font-bold tracking-tight">Create account</h2>
                    <p className="mt-1 text-sm text-slate-300">Your workspace is a few seconds away.</p>
                </div>
                <form
                    onSubmit={submitHandler}
                >
                    {registerError && (
                        <p className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200" role="alert">
                            {registerError}
                        </p>
                    )}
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
                            placeholder="At least 3 characters"
                        />
                    </div>
                    <button
                        type="submit"
                        className="btn-primary w-full py-3"
                    >
                        <i className="ri-user-add-line"></i>
                        Register
                    </button>
                </form>
                <p className="mt-5 text-sm text-slate-300">
                    Already have an account?{' '}
                    <Link to="/login" className="font-semibold text-indigo-300 hover:text-indigo-200">Login</Link>
                </p>
            </div>
        </div>
    )
}

export default Register