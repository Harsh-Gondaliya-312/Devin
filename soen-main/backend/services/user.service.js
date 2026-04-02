import userModel from '../models/user.model.js';



export const createUser = async ({
    email, password
}) => {

    if (!email || !password) {
        throw new Error('Email and password are required');
    }

    const hashedPassword = await userModel.hashPassword(password);

    try {
        const user = await userModel.create({
            email,
            password: hashedPassword
        });
        return user;
    } catch (error) {
        if (error.code === 11000) {
            const duplicate = new Error('An account with this email already exists');
            duplicate.statusCode = 409;
            throw duplicate;
        }
        throw error;
    }

}

export const getAllUsers = async ({ userId }) => {
    const users = await userModel.find({
        _id: { $ne: userId }
    });
    return users;
}