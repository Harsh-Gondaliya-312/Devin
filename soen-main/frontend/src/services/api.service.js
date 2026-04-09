import axios from '../config/axios';

export const ProjectAPI = {
    addCollaborators: async (projectId, users) => {
        try {
            const res = await axios.put('/projects/add-user', {
                projectId,
                users
            });
            return res.data;
        } catch (error) {
            console.error("Error adding collaborators", error);
            throw error;
        }
    },

    removeCollaborator: async (projectId, userToRemoveId) => {
        try {
            const res = await axios.put('/projects/remove-user', {
                projectId,
                userToRemoveId
            });
            return res.data;
        } catch (error) {
            console.error("Error removing collaborator", error);
            throw error;
        }
    }
};
