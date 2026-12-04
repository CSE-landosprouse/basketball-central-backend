require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const Joi = require("joi");
const multer = require("multer");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.set("trust proxy", 1);

app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const uploadsDirectory = path.join(__dirname, "uploads");

if (!fs.existsSync(uploadsDirectory)) {
    fs.mkdirSync(uploadsDirectory, { recursive: true });
}

app.use("/uploads", express.static(uploadsDirectory));

const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        callback(null, uploadsDirectory);
    },

    filename: (req, file, callback) => {
        const extension = path.extname(file.originalname);
        const fileName =
            `${Date.now()}-${Math.round(Math.random() * 1000000000)}` +
            extension;

        callback(null, fileName);
    }
});

const upload = multer({
    storage,
    limits: {
        fileSize: 5000000
    },

    fileFilter: (req, file, callback) => {
        if (file.mimetype.startsWith("image/")) {
            callback(null, true);
        } else {
            callback(new Error("Only image files may be uploaded."));
        }
    }
});

const username = encodeURIComponent(process.env.MONGODB_USERNAME);
const password = encodeURIComponent(process.env.MONGODB_PASSWORD);

const mongoUri =
    `mongodb+srv://${username}:${password}` +
    `@${process.env.MONGODB_CLUSTER}/testdb` +
    `?retryWrites=true&w=majority&appName=Cluster0`;

const teamSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true
        },

        city: {
            type: String,
            required: true
        },

        conference: {
            type: String,
            required: true
        },

        arena: {
            type: String,
            required: true
        },

        championships: {
            type: Number,
            required: true
        },

        logo: {
            type: String,
            required: true
        }
    },
    {
        timestamps: true
    }
);

const Team = mongoose.model("Team", teamSchema);

const starterTeams = [
    {
        name: "Boston Celtics",
        city: "Boston, Massachusetts",
        conference: "Eastern Conference",
        arena: "TD Garden",
        championships: 18,
        logo: "https://cdn.nba.com/logos/nba/1610612738/primary/L/logo.svg"
    },
    {
        name: "New York Knicks",
        city: "New York, New York",
        conference: "Eastern Conference",
        arena: "Madison Square Garden",
        championships: 2,
        logo: "https://cdn.nba.com/logos/nba/1610612752/primary/L/logo.svg"
    },
    {
        name: "Cleveland Cavaliers",
        city: "Cleveland, Ohio",
        conference: "Eastern Conference",
        arena: "Rocket Arena",
        championships: 1,
        logo: "https://cdn.nba.com/logos/nba/1610612739/primary/L/logo.svg"
    },
    {
        name: "Milwaukee Bucks",
        city: "Milwaukee, Wisconsin",
        conference: "Eastern Conference",
        arena: "Fiserv Forum",
        championships: 2,
        logo: "https://cdn.nba.com/logos/nba/1610612749/primary/L/logo.svg"
    },
    {
        name: "Oklahoma City Thunder",
        city: "Oklahoma City, Oklahoma",
        conference: "Western Conference",
        arena: "Paycom Center",
        championships: 1,
        logo: "https://cdn.nba.com/logos/nba/1610612760/primary/L/logo.svg"
    },
    {
        name: "Denver Nuggets",
        city: "Denver, Colorado",
        conference: "Western Conference",
        arena: "Ball Arena",
        championships: 1,
        logo: "https://cdn.nba.com/logos/nba/1610612743/primary/L/logo.svg"
    },
    {
        name: "Los Angeles Lakers",
        city: "Los Angeles, California",
        conference: "Western Conference",
        arena: "Crypto.com Arena",
        championships: 17,
        logo: "https://cdn.nba.com/logos/nba/1610612747/primary/L/logo.svg"
    },
    {
        name: "Golden State Warriors",
        city: "San Francisco, California",
        conference: "Western Conference",
        arena: "Chase Center",
        championships: 7,
        logo: "https://cdn.nba.com/logos/nba/1610612744/primary/L/logo.svg"
    }
];

const teamValidationSchema = Joi.object({
    name: Joi.string().trim().min(2).max(60).required(),
    city: Joi.string().trim().min(2).max(80).required(),
    conference: Joi.string()
        .valid("Eastern Conference", "Western Conference")
        .required(),
    arena: Joi.string().trim().min(2).max(80).required(),
    championships: Joi.number().integer().min(0).max(30).required(),
    logo: Joi.string().uri().allow("").optional()
});

const idValidationSchema = Joi.string().hex().length(24).required();

function getUploadedImageUrl(req) {
    return `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`;
}

async function connectToDatabase() {
    try {
        await mongoose.connect(mongoUri);

        console.log("Connected to MongoDB Atlas.");

        const teamCount = await Team.countDocuments();

        if (teamCount === 0) {
            await Team.insertMany(starterTeams);
            console.log("Starter teams added to MongoDB.");
        }
    } catch (error) {
        console.error("Could not connect to MongoDB Atlas:", error);
    }
}

app.get("/api/teams", async (req, res) => {
    try {
        const teams = await Team.find().sort({ createdAt: 1 });

        res.json(teams);
    } catch (error) {
        res.status(500).json({
            successful: false,
            error: "Unable to get teams."
        });
    }
});

app.post("/api/teams", upload.single("image"), async (req, res) => {
    const validation = teamValidationSchema.validate(req.body);

    if (validation.error) {
        return res.status(400).json({
            successful: false,
            error: validation.error.details[0].message
        });
    }

    if (!req.file && !validation.value.logo) {
        return res.status(400).json({
            successful: false,
            error: "A team logo image is required."
        });
    }

    try {
        const newTeam = new Team({
            ...validation.value,
            logo: req.file ? getUploadedImageUrl(req) : validation.value.logo
        });

        await newTeam.save();

        res.status(201).json({
            successful: true,
            team: newTeam
        });
    } catch (error) {
        res.status(500).json({
            successful: false,
            error: "Unable to add this team."
        });
    }
});

app.put("/api/teams/:id", upload.single("image"), async (req, res) => {
    const idValidation = idValidationSchema.validate(req.params.id);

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

    try {
        const existingTeam = await Team.findById(req.params.id);

        if (!existingTeam) {
            return res.status(404).json({
                successful: false,
                error: "Team not found."
            });
        }

        const updatedTeam = await Team.findByIdAndUpdate(
            req.params.id,
            {
                ...validation.value,
                logo: req.file
                    ? getUploadedImageUrl(req)
                    : validation.value.logo || existingTeam.logo
            },
            {
                new: true,
                runValidators: true
            }
        );

        res.status(200).json({
            successful: true,
            team: updatedTeam
        });
    } catch (error) {
        res.status(500).json({
            successful: false,
            error: "Unable to update this team."
        });
    }
});

app.delete("/api/teams/:id", async (req, res) => {
    const idValidation = idValidationSchema.validate(req.params.id);

    if (idValidation.error) {
        return res.status(400).json({
            successful: false,
            error: "A valid team ID is required."
        });
    }

    try {
        const deletedTeam = await Team.findByIdAndDelete(req.params.id);

        if (!deletedTeam) {
            return res.status(404).json({
                successful: false,
                error: "Team not found."
            });
        }

        res.status(200).json({
            successful: true,
            team: deletedTeam
        });
    } catch (error) {
        res.status(500).json({
            successful: false,
            error: "Unable to delete this team."
        });
    }
});

app.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        return res.status(400).json({
            successful: false,
            error: "Image upload failed. Images must be smaller than 5 MB."
        });
    }

    if (error) {
        return res.status(400).json({
            successful: false,
            error: error.message
        });
    }

    next();
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    connectToDatabase();
});