if [ "${SHANFLOW_SHELL_INTEGRATION:-}" = 1 ] && ! builtin declare -F __shanflow_prompt >/dev/null; then
  __shanflow_on=1
  __shanflow_status() { return "$1"; }
  __shanflow_done() {
    if [ "$__shanflow_ran" = 1 ]; then builtin printf '\033]133;D;%s;shanflow\007' "$1"; else builtin printf '\033]133;D;shanflow\007'; fi
    __shanflow_ran=0
  }
  __shanflow_prompt() {
    builtin printf '\033]133;A;shanflow\007'
    if [ "$PS1" != "$__shanflow_ps1" ]; then
      __shanflow_ps1="$PS1"'\[\033]133;B;shanflow\007\]'
      PS1=$__shanflow_ps1
    fi
    __shanflow_at_prompt=1
  }
  __shanflow_prompt_command() {
    __shanflow_rc=$?
    __shanflow_done "$__shanflow_rc"
    if [ ${#__shanflow_pc[@]} -gt 0 ]; then
      for __shanflow_c in "${__shanflow_pc[@]}"; do
        __shanflow_status "$__shanflow_rc"
        builtin eval "$__shanflow_c"
      done
    fi
    __shanflow_prompt
    __shanflow_status "$__shanflow_rc"
  }
  __shanflow_preexec() {
    __shanflow_dbg_rc=$?
    if [ "$__shanflow_at_prompt" = 1 ] && [ -z "${COMP_LINE:-}" ] && [ -z "${READLINE_LINE+x}" ]; then
      case "$BASH_COMMAND" in
        __shanflow_prompt_command*) ;;
        *) __shanflow_at_prompt=0; __shanflow_ran=1; builtin printf '\033]133;C;shanflow\007' ;;
      esac
    fi
    [ -z "$__shanflow_dbg" ] || { __shanflow_status "$__shanflow_dbg_rc"; builtin eval "$__shanflow_dbg"; }
  }
  __shanflow_trap_arg() { __shanflow_dbg=${3:-}; }
  __shanflow_bp_precmd() { __shanflow_done "$?"; __shanflow_prompt; }
  __shanflow_bp_preexec() { __shanflow_ran=1; builtin printf '\033]133;C;shanflow\007'; }
else
  __shanflow_on=
fi
builtin unset SHANFLOW_SHELL_INTEGRATION

if [ -n "${SHANFLOW_SHELL_LOGIN:-}" ]; then
  builtin unset SHANFLOW_SHELL_LOGIN
  if [ -r /etc/profile ]; then builtin source /etc/profile; fi
  if [ -r ~/.bash_profile ]; then builtin source ~/.bash_profile
  elif [ -r ~/.bash_login ]; then builtin source ~/.bash_login
  elif [ -r ~/.profile ]; then builtin source ~/.profile
  fi
else
  if [ -r /etc/bash.bashrc ]; then builtin source /etc/bash.bashrc; fi
  if [ -r ~/.bashrc ]; then builtin source ~/.bashrc; fi
fi

if [ -n "$__shanflow_on" ]; then
  __shanflow_ran=0
  __shanflow_at_prompt=0
  __shanflow_ps1=
  __shanflow_dbg=
  if [ -n "${bash_preexec_imported:-}${__bp_imported:-}" ]; then
    precmd_functions+=(__shanflow_bp_precmd)
    preexec_functions+=(__shanflow_bp_preexec)
  else
    __shanflow_pc=()
    if [ -n "${PROMPT_COMMAND:-}" ]; then __shanflow_pc=("${PROMPT_COMMAND[@]}"); fi
    builtin unset PROMPT_COMMAND
    PROMPT_COMMAND=__shanflow_prompt_command
    builtin eval "__shanflow_trap_arg $(builtin trap -p DEBUG)"
    builtin trap '__shanflow_preexec "$_"' DEBUG
  fi
fi
builtin unset __shanflow_on
