import os
import sys
import pty
import select
import struct
import fcntl
import termios
import signal

def set_size(fd, rows, cols):
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack('HHHH', rows, cols, 0, 0))

def main():
    cwd = sys.argv[1]
    shell = sys.argv[2]
    os.chdir(cwd)
    pid, fd = pty.fork()
    if pid == 0:
        os.environ.setdefault('TERM', 'xterm-256color')
        args = [shell, '-i']
        if shell.endswith('bash'):
            args = [shell, '--noprofile', '--norc', '-i']
        os.execv(shell, args)
    set_size(fd, 24, 80)
    stdin_fd = sys.stdin.fileno()
    stdout_fd = sys.stdout.fileno()
    ctrl_fd = 3
    alive = True

    def stop(_signum, _frame):
        nonlocal alive
        alive = False
        try:
            os.kill(pid, signal.SIGTERM)
        except OSError:
            pass

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    while alive:
        ready, _, _ = select.select([fd, stdin_fd, ctrl_fd], [], [], 0.2)
        if fd in ready:
            try:
                data = os.read(fd, 8192)
            except OSError:
                break
            if not data:
                break
            os.write(stdout_fd, data)
        if stdin_fd in ready:
            data = os.read(stdin_fd, 8192)
            if not data:
                break
            os.write(fd, data)
        if ctrl_fd in ready:
            data = os.read(ctrl_fd, 256)
            if not data:
                continue
            text = data.decode('utf-8', 'ignore').strip()
            if text.startswith('resize '):
                parts = text.split()
                if len(parts) == 3 and parts[1].isdigit() and parts[2].isdigit():
                    set_size(fd, int(parts[2]), int(parts[1]))
        try:
            waited = os.waitpid(pid, os.WNOHANG)
            if waited[0] == pid:
                break
        except ChildProcessError:
            break
    try:
        os.kill(pid, signal.SIGTERM)
    except OSError:
        pass
    try:
        os.waitpid(pid, 0)
    except OSError:
        pass

if __name__ == '__main__':
    main()
