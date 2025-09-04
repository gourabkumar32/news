// server.js
// Import necessary packages using ES module syntax
import express from 'express';
import axios from 'axios';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

// Configure dotenv
dotenv.config();

// Replicate __dirname functionality in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// --- Database Connection ---
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/wekend-news';

mongoose.connect(MONGO_URI)
    .then(() => console.log('Successfully connected to MongoDB.'))
    .catch(err => {
        console.error('MongoDB connection error:', err.message);
        process.exit(1);
    });

// --- App Configuration ---
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static('public'));

// --- Automatic Daily Trending Topics ---

// A master list of potential political topics. You can expand this list.
const masterTopicList = [
    "State Assembly Elections", "Digital India Act", "GST Council Meeting",
    "Infrastructure Projects", "Farmers Protest", "Foreign Policy",
    "Defence Acquisitions", "Unemployment Data", "Economic Growth",
    "Education Policy", "Healthcare Reforms", "Environmental Regulations",
    "Parliament Session", "Supreme Court Rulings", "Data Privacy Bill"
];

// Function to get a deterministic, daily-changing list of topics
function getDailyTrendingTopics(count = 5) {
    const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD format
    
    // Create a simple "seeded" random number generator based on the date
    let seed = 0;
    for (let i = 0; i < today.length; i++) {
        seed += today.charCodeAt(i);
    }
    const seededRandom = () => {
        const x = Math.sin(seed++) * 10000;
        return x - Math.floor(x);
    };

    // Shuffle the master list using the seeded random function
    const shuffled = [...masterTopicList].sort(() => 0.5 - seededRandom());

    // Return the first 'count' topics
    return shuffled.slice(0, count);
}


// --- Routes ---

// Helper function to fetch news from the API
const fetchNewsFromAPI = async (topic, pageToken) => {
    const API_KEY = process.env.NEWSDATA_API_KEY;
    if (!API_KEY) {
        throw new Error("API Key not configured.");
    }
    const searchQuery = topic ? encodeURIComponent(topic) : 'India%20politics';
    let newsAPIUrl = `https://newsdata.io/api/1/news?apikey=${API_KEY}&q=${searchQuery}&category=politics&language=en&country=in`;
    
    if (pageToken) {
        newsAPIUrl += `&page=${pageToken}`;
    }
    
    const response = await axios.get(newsAPIUrl);
    return {
        articles: response.data.results || [],
        nextPage: response.data.nextPage || null
    };
};

// Route for the initial page load
app.get('/', async (req, res) => {
    try {
        const data = await fetchNewsFromAPI("India politics", null);
        const trendingTopics = getDailyTrendingTopics(); // Get today's topics
        res.render('news', { ...data, error: null, trendingTopics });
    } catch (error) {
        console.error('Error fetching initial news:', error.message);
        let userMessage = 'An unexpected error occurred while fetching news.';
        if (error.response?.status) {
             userMessage = `Failed to load news. Service responded with status ${error.response.status}.`;
        }
        res.status(500).render('news', { articles: [], error: userMessage, nextPage: null, trendingTopics: getDailyTrendingTopics() });
    }
});

// API endpoint for filtering and infinite scroll
app.get('/api/news', async (req, res) => {
    const { page, topic } = req.query;
    try {
        const data = await fetchNewsFromAPI(topic, page);
        res.json(data);
    } catch (error) {
        console.error('API error fetching news:', error.message);
        res.status(500).json({ error: 'Failed to fetch more articles.' });
    }
});


// --- Server Startup ---
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});