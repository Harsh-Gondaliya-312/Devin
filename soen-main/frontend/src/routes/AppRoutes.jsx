import React from 'react'
import { Route, BrowserRouter, Routes } from 'react-router-dom'
import Login from '../screens/Login'
import Register from '../screens/Register'
import Home from '../screens/Home'
import Project from '../screens/Project'
import UserAuth from '../auth/UserAuth'
import Navbar from '../components/Navbar'

const AppRoutes = () => {
    return (
        <BrowserRouter>
            <div className="flex flex-col h-screen overflow-hidden bg-slate-950 text-slate-100">
                <Navbar />
                <div className="flex-grow overflow-auto h-full">
                    <Routes>
                        <Route path="/" element={<UserAuth><Home /></UserAuth>} />
                        <Route path="/login" element={<Login />} />
                        <Route path="/register" element={<Register />} />
                        <Route path="/project" element={<UserAuth><Project /></UserAuth>} />
                    </Routes>
                </div>
            </div>
        </BrowserRouter>
    )
}

export default AppRoutes