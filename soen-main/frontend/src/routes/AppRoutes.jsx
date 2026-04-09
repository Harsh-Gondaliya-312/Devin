import React, { Suspense, lazy } from 'react'
import { Route, BrowserRouter, Routes, Navigate } from 'react-router-dom'
import Login from '../screens/Login'
import Register from '../screens/Register'
import Home from '../screens/Home'
import UserAuth from '../auth/UserAuth'
import Navbar from '../components/Navbar'

// Lazy load the heavy Project Workspace to optimize initial bundle size
const Project = lazy(() => import('../screens/Project'))

const LoadingScreen = () => (
    <div className="h-full w-full bg-slate-950 flex justify-center items-center text-slate-400">
        <i className="ri-loader-line animate-spin text-4xl"></i>
    </div>
)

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
                        <Route path="/project" element={
                            <UserAuth>
                                <Suspense fallback={<LoadingScreen />}>
                                    <Project />
                                </Suspense>
                            </UserAuth>
                        } />
                        {/* Catch-all route to fallback unrecognized URLs */}
                        <Route path="*" element={<Navigate to="/" />} />
                    </Routes>
                </div>
            </div>
        </BrowserRouter>
    )
}

export default AppRoutes