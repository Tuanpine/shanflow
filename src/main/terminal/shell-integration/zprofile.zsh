if [[ -n ${__shanflow_user_zdotdir+x} ]]; then ZDOTDIR=$__shanflow_user_zdotdir; else builtin unset ZDOTDIR; fi
if [[ -f ${ZDOTDIR:-$HOME}/.zprofile ]]; then builtin source ${ZDOTDIR:-$HOME}/.zprofile; fi
if [[ -n ${ZDOTDIR+x} ]]; then __shanflow_user_zdotdir=$ZDOTDIR; else builtin unset __shanflow_user_zdotdir; fi
ZDOTDIR=$__shanflow_zdotdir
