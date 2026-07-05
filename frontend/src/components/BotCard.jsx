import { useNavigate } from "react-router-dom";
import { fmtDate, fmtDateTime } from "../utils/date";
import Tooltip from "./Tooltip";
import BotAvatar from "./BotAvatar";

function BotCard({ bot }) {
  const navigate = useNavigate();
  const shared = bot.is_public === true;
  const ready = bot.ready !== false;

  return (
    <div
      onClick={() => navigate(`/bot/${bot.bot_id}`)}
      className="group bg-surface-container border border-surface-variant hover:border-primary/50
                 rounded-lg p-6 cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
    >
      <div className="flex items-center justify-between mb-4">
        <BotAvatar name={bot.name} id={bot.bot_id} size={40} />

        <span
          className={`inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide px-2 py-1 rounded-full ${
            shared ? "bg-green-500/10 text-green-400" : "bg-surface-variant text-on-surface-variant"
          }`}
        >
          <span className="material-symbols-outlined text-xs">
            {shared ? "public" : "lock"}
          </span>
          {shared ? "Shared" : "Private"}
        </span>
      </div>

      <h3 className="text-lg font-semibold text-on-surface mb-5 truncate">
        {bot.name || "Untitled Bot"}
      </h3>

      <div className="space-y-2 text-sm font-code text-on-surface-variant">
        <div className="flex justify-between">
          <span className="text-outline">Status</span>
          <span className={ready ? "text-green-400" : "text-tertiary"}>
            {ready ? "Ready" : "Not Ready"}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-outline">Last Uploaded</span>
          <Tooltip label={fmtDateTime(bot.last_uploaded)} className="max-w-[55%]">
            <span className="text-on-surface truncate">
              {fmtDate(bot.last_uploaded)}
            </span>
          </Tooltip>
        </div>
      </div>

      <button
        className="mt-5 w-full border border-surface-variant rounded-lg py-2 text-on-surface
                   hover:border-primary hover:text-primary transition-colors flex items-center justify-center gap-1"
      >
        Open Bot
        <span className="material-symbols-outlined text-base">arrow_forward</span>
      </button>
    </div>
  );
}

export default BotCard;
