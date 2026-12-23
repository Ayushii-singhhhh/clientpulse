import { connection } from "next/server";
import connectDB from "@/lib/db";
import { getCurrentUserId } from "@/lib/auth";
import { escapeRegex } from "@/lib/validations/client";
import Client from "@/models/Client";
import Interaction from "@/models/Interaction";
import Quotation from "@/models/Quotation";
import Task from "@/models/Task";

const RESULT_LIMIT = 5;

export async function GET(request) {
  await connection();

  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawQuery = request.nextUrl.searchParams.get("q") || "";
  const query = rawQuery.trim();

  if (query.length < 2) {
    return Response.json({
      clients: [],
      interactions: [],
      quotations: [],
      tasks: [],
    });
  }

  const regex = new RegExp(escapeRegex(query), "i");

  try {
    await connectDB();

    const [clientDocs, interactionDocs, quotationDocs, taskDocs] =
      await Promise.all([
        Client.find({
          userId,
          $or: [
            { name: regex },
            { company: regex },
            { phone: regex },
            { aliases: regex },
          ],
        })
          .select("name company status")
          .sort({ updatedAt: -1 })
          .limit(RESULT_LIMIT)
          .lean(),
        Interaction.find({
          userId,
          $or: [
            { title: regex },
            { details: regex },
            { requirements: regex },
          ],
        })
          .populate("clientId", "name")
          .select("title type clientId requirements occurredAt")
          .sort({ occurredAt: -1 })
          .limit(RESULT_LIMIT)
          .lean(),
        Quotation.find({
          userId,
          $or: [{ title: regex }, { notes: regex }],
        })
          .populate("clientId", "name")
          .select("title amount status clientId")
          .sort({ createdAt: -1 })
          .limit(RESULT_LIMIT)
          .lean(),
        Task.find({
          userId,
          $or: [{ title: regex }, { description: regex }],
        })
          .populate("clientId", "name")
          .select("title status type clientId")
          .sort({ createdAt: -1 })
          .limit(RESULT_LIMIT)
          .lean(),
      ]);

    const clients = clientDocs.map((doc) => ({
      id: doc._id.toString(),
      name: doc.name || "",
      company: doc.company || "",
      status: doc.status || "active",
      href: `/clients/${doc._id.toString()}`,
    }));

    const interactions = interactionDocs.map((doc) => {
      const clientId = doc.clientId?._id ? doc.clientId._id.toString() : null;
      const matchedRequirement = Array.isArray(doc.requirements)
        ? doc.requirements.some((r) => regex.test(r))
        : false;
      const tab = matchedRequirement ? "requirements" : "history";

      return {
        id: doc._id.toString(),
        title: doc.title || "",
        type: doc.type || "note",
        clientName: doc.clientId?.name || "Client",
        href: clientId ? `/clients/${clientId}?tab=${tab}` : "/clients",
      };
    });

    const quotations = quotationDocs.map((doc) => {
      const clientId = doc.clientId?._id ? doc.clientId._id.toString() : null;
      return {
        id: doc._id.toString(),
        title: doc.title || "",
        amount: Number(doc.amount) || 0,
        status: doc.status || "draft",
        clientName: doc.clientId?.name || "Client",
        href: clientId ? `/clients/${clientId}?tab=quotations` : "/clients",
      };
    });

    const tasks = taskDocs.map((doc) => {
      const clientId = doc.clientId?._id ? doc.clientId._id.toString() : null;
      return {
        id: doc._id.toString(),
        title: doc.title || "",
        status: doc.status || "pending",
        type: doc.type || "task",
        clientName: doc.clientId?.name || null,
        href: clientId ? `/clients/${clientId}?tab=tasks` : "/tasks",
      };
    });

    return Response.json({
      clients,
      interactions,
      quotations,
      tasks,
    });
  } catch (error) {
    console.error("Global search error:", error?.message || "Unknown error");
    return Response.json(
      { error: "Unable to perform search right now" },
      { status: 500 }
    );
  }
}
