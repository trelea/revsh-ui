import { useCallback, useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebglAddon } from "@xterm/addon-webgl";
import "@xterm/xterm/css/xterm.css";
import type { Machine } from "@/types/machine";
import { useSendCommand } from "@/hooks/use-send-command";
import {
  useMachineOutput,
  sendInput,
  sendResize,
  type ConnectionState,
  type MachineOutputEvent,
} from "@/hooks/use-machine-output";

const CSI = "\x1b[";

const THEME = {
  background: "#00000000",
  foreground: "#e4e4e7",
  cursor: "#e4e4e7",
  selectionBackground: "#27272a",
};

function writeBanner(term: Terminal, machine: Machine | null, raw: boolean) {
  if (!machine) {
    term.writeln(
      `${CSI}90mSelect a machine from the panel to start a session.${CSI}0m`,
    );
    return;
  }
  term.writeln(
    `${CSI}90mSession opened on ${CSI}0m${CSI}97m${machine.hostname}${CSI}0m ${CSI}90m(${machine.os} ${machine.os_version} · ${machine.public_ip})${CSI}0m`,
  );
  if (raw) {
    term.writeln(
      `${CSI}90mInteractive PTY attached — TUI apps (vim, htop, nano) fully supported.${CSI}0m`,
    );
  } else {
    term.writeln(
      `${CSI}33msocket offline — fallback line mode.${CSI}0m ${CSI}90mType a command and press Enter (sent via REST /exec).${CSI}0m`,
    );
  }
}

function writePrompt(term: Terminal, hostname?: string) {
  if (hostname) {
    term.write(`${CSI}32m${hostname}${CSI}0m ${CSI}90m$${CSI}0m `);
  } else {
    term.write(`${CSI}90m$${CSI}0m `);
  }
}

interface TerminalPanelProps {
  machine: Machine | null;
}

export function TerminalPanel({ machine }: TerminalPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const machineIdRef = useRef<string | null>(null);
  const lineBufferRef = useRef("");
  const submitRef = useRef<(command: string) => void>(() => {});

  const { mutate: execute } = useSendCommand();
  const echoSentAtRef = useRef<number | null>(null);
  const pendingOutputRef = useRef<string[]>([]);
  const flushScheduledRef = useRef(false);

  const flushOutput = useCallback(() => {
    flushScheduledRef.current = false;
    const chunks = pendingOutputRef.current;
    if (chunks.length === 0) return;
    pendingOutputRef.current = [];
    termRef.current?.write(chunks.join(""));
  }, []);

  const connectionState: ConnectionState = useMachineOutput(
    useCallback((event: MachineOutputEvent) => {
      // PTY output already carries proper \r\n sequences — write as-is.
      if (event.machine_id !== machineIdRef.current) return;

      if (import.meta.env.DEV && echoSentAtRef.current !== null) {
        const rtt = performance.now() - echoSentAtRef.current;
        console.debug(`[terminal] echo RTT: ${rtt.toFixed(1)}ms`);
        echoSentAtRef.current = null;
      }

      // Coalesce bursts into a single write per animation frame so output
      // floods (find, cat on a big file) can't starve the main thread.
      pendingOutputRef.current.push(event.output);
      if (!flushScheduledRef.current) {
        flushScheduledRef.current = true;
        requestAnimationFrame(flushOutput);
      }
    }, [flushOutput]),
  );

  const rawMode = connectionState === "connected";
  const rawModeRef = useRef(rawMode);
  useEffect(() => {
    rawModeRef.current = rawMode;
  }, [rawMode]);

  const handleSubmit = useCallback(
    (command: string) => {
      const term = termRef.current;
      const machineId = machineIdRef.current;
      if (!term || !machineId || rawModeRef.current) return;

      execute(
        { machineId, command },
        {
          onError: (error) => {
            term.writeln(
              `${CSI}91merror:${CSI}0m ${error instanceof Error ? error.message : String(error)}`,
            );
            writePrompt(term);
          },
        },
      );
    },
    [execute],
  );

  useEffect(() => {
    submitRef.current = handleSubmit;
  }, [handleSubmit]);

  // Create the terminal instance once
  useEffect(() => {
    const term = new Terminal({
      fontFamily:
        "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
      fontSize: 13,
      lineHeight: 1,
      letterSpacing: 0,
      cursorBlink: true,
      cursorStyle: "bar",
      convertEol: false,
      allowProposedApi: true,
      theme: THEME,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(containerRef.current!);

    // GPU-accelerated renderer — the DOM renderer chokes on output floods.
    const webgl = new WebglAddon();
    webgl.onContextLoss(() => webgl.dispose());
    term.loadAddon(webgl);

    fit.fit();
    term.focus();
    termRef.current = term;

    const reportSize = () => {
      const machineId = machineIdRef.current;
      if (machineId) {
        sendResize(machineId, term.rows, term.cols);
      }
    };
    reportSize();

    const resizeObserver = new ResizeObserver(() => fit.fit());
    resizeObserver.observe(containerRef.current!);

    const resizeDisposable = term.onResize(reportSize);

    return () => {
      resizeDisposable.dispose();
      resizeObserver.disconnect();
      term.dispose();
      termRef.current = null;
    };
  }, []);

  // Reset the view only when switching machines (not on background refetches)
  const machineId = machine?.machine_id ?? null;
  useEffect(() => {
    machineIdRef.current = machineId;
    const term = termRef.current;
    if (!term) return;
    lineBufferRef.current = "";
    term.reset();
    writeBanner(term, machineId ? machine : null, rawModeRef.current);
    if (!rawModeRef.current) writePrompt(term);
    // Re-sync remote PTY size after reset
    if (machineId) sendResize(machineId, term.rows, term.cols);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [machineId]);

  // Keyboard handling: raw keystroke streaming when connected,
  // local line-editing + REST /exec fallback otherwise.
  useEffect(() => {
    const term = termRef.current;
    if (!term) return;

    const dataDisposable = term.onData((data) => {
      const machineIdCurrent = machineIdRef.current;

      if (rawModeRef.current) {
        if (!machineIdCurrent) return;
        if (import.meta.env.DEV && data.length === 1) {
          echoSentAtRef.current = performance.now();
        }
        sendInput(machineIdCurrent, data);
        return;
      }

      // ── Fallback line mode (socket offline) ──
      const buffer = lineBufferRef.current;

      switch (data) {
        case "\r": {
          const command = buffer.trim();
          lineBufferRef.current = "";
          term.write("\r\n");
          if (command.length > 0) submitRef.current(command);
          else writePrompt(term);
          break;
        }
        case "\u007f": {
          if (buffer.length > 0) {
            lineBufferRef.current = buffer.slice(0, -1);
            term.write("\b \b");
          }
          break;
        }
        case "\u0003": {
          lineBufferRef.current = "";
          term.write("^C\r\n");
          writePrompt(term);
          break;
        }
        case "\u000c": {
          term.clear();
          writePrompt(term);
          break;
        }
        default: {
          if (data >= " " || data === "\t") {
            lineBufferRef.current = buffer + data;
            term.write(data);
          }
        }
      }
    });

    return () => dataDisposable.dispose();
  }, []);

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      <div
        ref={containerRef}
        className="min-h-0 flex-1 px-3 pt-2 pb-6"
        aria-label="Remote shell terminal"
      />
      <div className="pointer-events-none absolute right-3 bottom-2 flex items-center gap-2 text-muted-foreground text-xs">
        <span
          className={`inline-block size-2 rounded-full ${
            connectionState === "connected"
              ? "bg-emerald-500"
              : connectionState === "connecting"
                ? "bg-amber-500"
                : "bg-red-500"
          }`}
        />
        {connectionState === "connected" ? "pty attached" : `socket: ${connectionState}`}
      </div>
    </div>
  );
}
