import express from "express";
import path from "path";
import dotenv from "dotenv";
import { exec } from "child_process";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { ServiceType, Inquiry } from "./src/types";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// In-memory store for inquiries with realistic initial mock leads
let inquiries: Inquiry[] = [
  {
    id: "1",
    name: "Yasmine Belkacem",
    email: "yasmine.belk@gmail.com",
    phone: "+34 600 123 456",
    whatsapp: "+34 600 123 456",
    services: [ServiceType.INVESTING, ServiceType.RENOVATING],
    budget: "€500,000 - €1,000,000",
    message: "Interested in acquiring a rustic villa in the Andalusia/Beni-Snassen style and performing a complete sustainable renovation. Looking for strong ROI as a boutique rental.",
    createdAt: new Date(Date.now() - 3600000 * 24).toISOString(), // 1 day ago
    status: "contacted",
    aiProposal: `# Bespoke Strategy Brief: Yasmine Belkacem
### Prepared by Casa Beni-Snassen Investment Board

**1. Investment Outlook & Sentiment**
A budget range of €500k to €1M is highly competitive for the Andalusian and broader Atlantic coastal/inland boutique segments. Acquiring a property with rustic charm and renovating to modern energy-efficient luxury standard offers a projected yield of 7.2% to 9.5% annually, driven by high demand for authentic, high-end vacation properties.

**2. Actionable Roadmap**
- **Acquisition**: Scan off-market rustic estates in high-demand pockets. Target properties priced between €300k - €450k to leave ample capital for high-end renovation.
- **Renovation Strategy**: Blend rustic heritage masonry with contemporary Scandinavian-Atlantic interiors (open layouts, oversized glazing, sustainable micro-cement floors, and smart solar climate control).
- **Yield Maximization**: Furnish under the Casa Beni-Snassen signature aesthetic to attract premium corporate and vacation rentals.

**3. Tailored Value Proposition**
Casa Beni-Snassen provides an integrated turn-key solution: we identify the structural shell, execute premium architectural renovations via our elite design teams, and coordinate property launch. Our deep expertise in rustic-meets-modern designs guarantees an asset of lasting elegance.`
  },
  {
    id: "2",
    name: "Marc Dumont",
    email: "m.dumont@invest-eu.com",
    phone: "+33 6 89 22 11 00",
    whatsapp: "+33 6 89 22 11 00",
    services: [ServiceType.BUYING, ServiceType.INVESTING],
    budget: "€1,000,000 - €3,000,000",
    message: "Seeking to secure a beachfront villa or penthouse with sea views. High-end finish is required.",
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(), // 2 hours ago
    status: "pending",
    aiProposal: `# Bespoke Strategy Brief: Marc Dumont
### Prepared by Casa Beni-Snassen Investment Board

**1. Investment Outlook & Sentiment**
With a strong capital commitment of €1M to €3M, you are positioned in the top tier of the Atlantic premium beachfront sector. Beachfront properties are exceptionally resilient assets that appreciate at 4-6% annually, even in shifting macro environments. 

**2. Actionable Roadmap**
- **Sourcing**: Deploy our direct-to-owner off-market pipeline to locate properties with direct beach access or panoramic clifftop ocean views.
- **Due Diligence**: Strict legal audits regarding coastal construction acts (Ley de Costas) to ensure absolute compliance.
- **Asset Optimization**: Highlight options for minor luxury updates (infinity edge additions, modern wellness rooms) that double rental yield potential.

**3. Tailored Value Proposition**
Our white-glove buying service ensures absolute discretion, legal security, and immediate access to off-market estates not published on standard channels. We handle the entire transaction from offer to final deed registration.`
  }
];

// Initialize Gemini Client
const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    })
  : null;

// API: Download Codebase ZIP Package
app.get("/api/download-zip", (req, res) => {
  const pythonCmd = `python3 -c "import zipfile, os; zipf = zipfile.ZipFile('casa-beni-snassen.zip', 'w', zipfile.ZIP_DEFLATED); [zipf.write(os.path.join(root, file), os.path.relpath(os.path.join(root, file), '.')) for root, dirs, files in os.walk('.') for file in files if not any(x in root or x in file for x in ['node_modules', 'dist', '.git', 'casa-beni-snassen.zip', 'casa-beni-snassen.tar.gz'])]; zipf.close()"`;
  
  exec(pythonCmd, (error) => {
    if (error) {
      console.error("ZIP packaging error:", error);
      return res.status(500).json({ error: "Failed to generate ZIP package." });
    }
    res.download(path.join(process.cwd(), "casa-beni-snassen.zip"), "casa-beni-snassen-project.zip");
  });
});

// API: Submit Consultation Form
app.post("/api/consultation", async (req, res) => {
  try {
    const { name, email, phone, whatsapp, services, budget, message } = req.body;

    if (!name || !email || !services || !services.length) {
      return res.status(400).json({ error: "Name, email, and at least one service are required." });
    }

    // Determine tailored parameters for the non-AI strategy brief
    const servicesStr = services.map((s: string) => s.charAt(0).toUpperCase() + s.slice(1)).join(", ");
    
    // Custom Investment Outlook by Budget Tier
    let outlookParagraph = "";
    if (budget.includes("Under €250,000")) {
      outlookParagraph = "At this initial tier, the Spain & Atlantic corridor presents solid entry-level opportunities, specifically in modernizing rustic inland apartments or securing high-yield renovation shares. Standard appreciation in this segment is estimated at 5.1% annually, offering a sturdy foundation.";
    } else if (budget.includes("250k") || budget.includes("250,000")) {
      outlookParagraph = "With capital allocated between €250k and €500k, you are in a prime position to acquire historical properties requiring luxury renovations in emerging Atlantic coastal towns. This segment currently yields an average of 6.8% in annual rental returns.";
    } else if (budget.includes("500k") || budget.includes("500,000")) {
      outlookParagraph = "A budget range of €500k to €1.5M is highly competitive for the Andalusian and broader Atlantic coastal boutique segments. Sourcing authentic rustics to remodel as energy-independent smart estates offers projected yields of 7.5% to 9.8% annually.";
    } else {
      outlookParagraph = "With capital exceeding €1.5M, you have elite access to frontline beachfront estates in the coveted Atlantic corridor. This top-tier segment remains highly resilient, boasting a historical 8-12% capital appreciation even in shifting macro environments.";
    }

    // Custom Roadmap Bullets by Selected Services
    let roadmapBullets = "";
    if (services.includes("investing") || services.includes("Investing")) {
      roadmapBullets += "- **Portfolio Sourcing & ROI Sizing**: Compile active listings and off-market parcels tailored for passive high-yield returns.\n";
    }
    if (services.includes("buying") || services.includes("Buying")) {
      roadmapBullets += "- **Off-Market Sourcing**: Deploy our direct-to-owner database to trace prime off-market beachfront villas.\n- **Legal Representation**: Secure direct representation with bilingual Spanish and Atlantic legal experts.\n";
    }
    if (services.includes("selling") || services.includes("Selling")) {
      roadmapBullets += "- **Elite Market Placement**: Style and present the asset under the Casa Beni-Snassen signature aesthetic to target global investors.\n- **Private Placements**: Secure direct off-market placement with our global network of high-net-worth buyers.\n";
    }
    if (services.includes("renovating") || services.includes("Renovating")) {
      roadmapBullets += "- **Architectural Heritage Harmonization**: Blend classic Atlantic masonry with modern Scandinavian elements (open layouts, panoramic glazing).\n- **Sustainable Engineering**: Install solar smart microgrids and micro-cement climate floors to reduce energy overheads by up to 60%.\n";
    }

    // Default bullets if empty
    if (!roadmapBullets) {
      roadmapBullets = "- **Initial Sourcing & Sizing**: Sifting active and off-market inventory aligned with your budget.\n- **Consultation follow-up**: Full architectural and legal audit setup.\n";
    }

    const aiProposal = `# Bespoke Strategy Brief: ${name}
### Prepared by Casa Beni-Snassen Investment Board

Thank you for contacting **Casa Beni-Snassen**. Here is your tailored non-AI strategy brief based on your selected services (**${servicesStr}**) and budget of **${budget}**.

**1. Investment Outlook & Sentiment**
${outlookParagraph}

**2. Actionable Roadmap**
${roadmapBullets}
**3. Tailored Value Proposition**
At Casa Beni-Snassen, we coordinate exclusive, turn-key investment journeys in Spain and the Atlantic corridor. Our 100% in-house management ensures absolute alignment of architectural heritage with modern luxury standards. We will contact you at **${whatsapp || phone || email}** shortly to arrange your comprehensive video or in-person consultation.

${message ? `*Client Vision Statement:* "${message}"` : ""}`;

    const newInquiry: Inquiry = {
      id: Math.random().toString(36).substr(2, 9),
      name,
      email,
      phone: phone || "",
      whatsapp: whatsapp || "",
      services,
      budget,
      message: message || "",
      createdAt: new Date().toISOString(),
      status: "pending",
      aiProposal,
    };

    inquiries.unshift(newInquiry);
    res.status(201).json(newInquiry);
  } catch (error: any) {
    console.error("Inquiry submission error:", error);
    res.status(500).json({ error: error.message || "An error occurred while processing your consultation request." });
  }
});

// API: Get All Inquiries (for Yasser's Portal)
app.get("/api/inquiries", (req, res) => {
  res.json(inquiries);
});

// API: Update Inquiry Status
app.post("/api/inquiries/:id/status", (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!["pending", "contacted", "completed"].includes(status)) {
    return res.status(400).json({ error: "Invalid status value" });
  }

  const inquiryIndex = inquiries.findIndex((inq) => inq.id === id);
  if (inquiryIndex === -1) {
    return res.status(404).json({ error: "Inquiry not found" });
  }

  inquiries[inquiryIndex].status = status;
  res.json(inquiries[inquiryIndex]);
});

// Serve frontend assets
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development middleware integrated.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production static files serving from dist/.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
