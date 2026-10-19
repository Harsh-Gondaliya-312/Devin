import React, { useContext, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { UserContext } from '../context/user.context'
import axios from '../config/axios'

const UserAuth = ({ children }) => {

    const { user, setUser } = useContext(UserContext)
    const [ loading, setLoading ] = useState(true)
    const navigate = useNavigate()

    useEffect(() => {
        const token = localStorage.getItem('token')

        if (!token) {
            navigate('/login')
            return
        }

        if (user) {
            setLoading(false)
            return
        }

        axios.get('/users/profile')
            .then((res) => {
                setUser(res.data.user)
                setLoading(false)
            })
            .catch(() => {
                localStorage.removeItem('token')
                navigate('/login')
            })
    }, [ user, navigate, setUser ])

    if (loading) {
        return (
            <div className="h-full w-full flex flex-col items-center justify-center gap-4 py-20">
                <div className="w-10 h-10 border-4 border-slate-700 border-t-indigo-500 rounded-full animate-spin"></div>
                <p className="text-slate-400 text-sm font-medium animate-pulse">Authenticating...</p>
            </div>
        )
    }

    return (
        <>
            {children}</>
    )
}

export default UserAuth
