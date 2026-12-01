require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const Joi = require("joi");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const username = encodeURIComponent(process.env.MONGODB_USERNAME);
const password = encodeURIComponent(process.env.MONGODB_PASSWORD);

const mongoUri =
    `mongodb+srv://${username}:${password}` +
    `@${process.env.MONGODB_CLUSTER}/testdb` +
    `?retryWrites=true&w=majority&appName=Cluster0`;

const schema = new mongoose.Schema({
    name: String
});

const Message = mongoose.model("Message", schema);

const teams = [
    {
        _id: 1,
        name: "Boston Celtics",
        city: "Boston, Massachusetts",
        conference: "Eastern Conference",
        arena: "TD Garden",
        championships: 18,
        logo: "https://cdn.nba.com/logos/nba/1610612738/primary/L/logo.svg"
    },
    {
        _id: 2,
        name: "New York Knicks",
        city: "New York, New York",
        conference: "Eastern Conference",
        arena: "Madison Square Garden",
        championships: 2,
        logo: "https://cdn.nba.com/logos/nba/1610612752/primary/L/logo.svg"
    },
    {
        _id: 3,
        name: "Cleveland Cavaliers",
        city: "Cleveland, Ohio",
        conference: "Eastern Conference",
        arena: "Rocket Arena",
        championships: 1,
        logo: "https://cdn.nba.com/logos/nba/1610612739/primary/L/logo.svg"
    },
    {
        _id: 4,
        name: "Milwaukee Bucks",
        city: "Milwaukee, Wisconsin",
        conference: "Eastern Conference",
        arena: "Fiserv Forum",
        championships: 2,
        logo: "https://cdn.nba.com/logos/nba/1610612749/primary/L/logo.svg"
    },
    {
        _id: 5,
        name: "Oklahoma City Thunder",
        city: "Oklahoma City, Oklahoma",
        conference: "Western Conference",
        arena: "Paycom Center",
        championships: 1,
        logo: "https://cdn.nba.com/logos/nba/1610612760/primary/L/logo.svg"
    },
    {
        _id: 6,
        name: "Denver Nuggets",
        city: "Denver, Colorado",
        conference: "Western Conference",
        arena: "Ball Arena",
        championships: 1,
        logo: "https://cdn.nba.com/logos/nba/1610612743/primary/L/logo.svg"
    },
    {
        _id: 7,
        name: "Los Angeles Lakers",
        city: "Los Angeles, California",
        conference: "Western Conference",
        arena: "Crypto.com Arena",
        championships: 17,
        logo: "https://cdn.nba.com/logos/nba/1610612747/primary/L/logo.svg"
    },
    {
        _id: 8,
        name: "Golden State Warriors",
        city: "San Francisco, California",
        conference: "Western Conference",
        arena: "Chase Center",
        championships: 7,
        logo: "https://cdn.nba.com/logos/nba/1610612744/primary/L/logo.svg"
    }
];

const teamValidationSchema = Joi.object({
    name: Joi.string().min(2).max(60).required(),
    city: Joi.string().min(2).max(80).required(),
    conference: Joi.string()
        .valid("Eastern Conference", "Western Conference")
        .required(),
    arena: Joi.string().min(2).max(80).required(),
    championships: Joi.number().integer().min(0).max(30).required(),
    logo: Joi.string().uri().required()
});

const idValidationSchema = Joi.number().integer().positive().required();

async function connectToDatabase() {
    try {
        await mongoose.connect(mongoUri);

        console.log("Connected to MongoDB Atlas.");

        const existingMessage = await Message.findOne({
            name: "Hello World"
        });

        if (!existingMessage) {
            const message = new Message({
                name: "Hello World"
            });

            await message.save();
            console.log("Hello World message created.");
        }
    } catch (error) {
        console.error("Could not connect to MongoDB Atlas:", error);
    }
}

app.get("/api/teams", (req, res) => {
    res.json(teams);
});

app.post("/api/teams", (req, res) => {
    const validation = teamValidationSchema.validate(req.body);

    if (validation.error) {
        return res.status(400).json({
            successful: false,
            error: validation.error.details[0].message
        });
    }

    const newTeam = {
        _id: Math.max(...teams.map((team) => team._id), 0) + 1,
        ...validation.value
    };

    teams.push(newTeam);

    res.status(201).json({
        successful: true,
        team: newTeam
    });
});

app.put("/api/teams/:id", (req, res) => {
    const teamId = Number(req.params.id);
    const idValidation = idValidationSchema.validate(teamId);

    if (idValidation.error) {
        return res.status(400).json({
            successful: false,
            error: "A valid team ID is required."
        });
    }

    const validation = teamValidationSchema.validate(req.body);

    if (validation.error) {
        return res.status(400).json({
            successful: false,
            error: validation.error.details[0].message
        });
    }

    const teamIndex = teams.findIndex((team) => team._id === teamId);

    if (teamIndex === -1) {
        return res.status(404).json({
            successful: false,
            error: "Team not found."
        });
    }

    const updatedTeam = {
        _id: teamId,
        ...validation.value
    };

    teams[teamIndex] = updatedTeam;

    res.status(200).json({
        successful: true,
        team: updatedTeam
    });
});

app.delete("/api/teams/:id", (req, res) => {
    const teamId = Number(req.params.id);
    const idValidation = idValidationSchema.validate(teamId);

    if (idValidation.error) {
        return res.status(400).json({
            successful: false,
            error: "A valid team ID is required."
        });
    }

    const teamIndex = teams.findIndex((team) => team._id === teamId);

    if (teamIndex === -1) {
        return res.status(404).json({
            successful: false,
            error: "Team not found."
        });
    }

    const deletedTeam = teams.splice(teamIndex, 1)[0];

    res.status(200).json({
        successful: true,
        team: deletedTeam
    });
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    connectToDatabase();
});