import dotenv from "dotenv"
dotenv.config({
    path: './.env'
});

import connectDB from "./config/database.js";
import app from "./app.js";



const startServer = async () => {
    try {
        await connectDB();

        

        const port = process.env.PORT || 8000;

        app.listen(port, () => {
            console.log(`server is running on port :
            ${port}`);

            })
         
    } catch (error) {
        console.log("MongoDb connection failed!!", error)
        
    }
}

startServer();
