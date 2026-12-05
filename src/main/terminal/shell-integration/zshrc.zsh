if [[ -n ${__shanflow_user_zdotdir+x} ]]; then ZDOTDIR=$__shanflow_user_zdotdir; else builtin unset ZDOTDIR; fi
if [[ ${HISTFILE-} == "$__shanflow_zdotdir/.zsh_history" ]]; then HISTFILE=${ZDOTDIR:-$HOME}/.zsh_history; fi

if [[ -n $__shanflow_on ]] && (( ! ${+functions[__shanflow_done]} )); then
  __shanflow_ran=
  __shanflow_done() {
    local ret=$?
    if [[ -n $__shanflow_ran ]]; then builtin printf '\e]133;D;%s;shanflow\a' $ret; else builtin printf '\e]133;D;shanflow\a'; fi
    __shanflow_ran=
    return ret
  }
  __shanflow_prompt() {
    builtin printf '\e]133;A;shanflow\a'
    [[ $PS1 == *$'%{\e]133;B;shanflow\a%}' ]] || PS1=$PS1$'%{\e]133;B;shanflow\a%}'
  }
  __shanflow_preexec() {
    __shanflow_ran=1
    builtin printf '\e]133;C;shanflow\a'
  }
else
  __shanflow_on=
fi

if [[ -f ${ZDOTDIR:-$HOME}/.zshrc ]]; then builtin source ${ZDOTDIR:-$HOME}/.zshrc; fi

if [[ -n $__shanflow_on ]]; then
  builtin typeset -ga precmd_functions preexec_functions
  precmd_functions=(__shanflow_done "${precmd_functions[@]}" __shanflow_prompt)
  preexec_functions+=(__shanflow_preexec)
fi
builtin unset __shanflow_on __shanflow_zdotdir __shanflow_user_zdotdir
