import mongoose from "mongoose";

export const getMongoUri = () => {
    const uri = process.env.MONGODB_URI;

    if (!uri) {
        throw new Error("MONGODB_URI is required");
    }

    return uri.replace(/\/\?eye-clinic(?:=[^&"]*)?/, "/eye-clinic");
};

const connectDB = async () => {
    try {
        const connectionInstance = await mongoose.connect 
        (getMongoUri())
        console.log(`\n MongoDB connected!!! 
            ${connectionInstance.connection.host}`);
    } catch (error) {
        console.log("MongoDB connection failed", error);
        process.exit(1)
        
    }
}

export default connectDB;
