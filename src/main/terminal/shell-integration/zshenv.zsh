__shanflow_zdotdir=$ZDOTDIR
if [[ ${SHANFLOW_SHELL_INTEGRATION-} == 1 ]]; then __shanflow_on=1; else __shanflow_on=; fi
if [[ -n ${SHANFLOW_USER_ZDOTDIR+x} ]]; then __shanflow_user_zdotdir=$SHANFLOW_USER_ZDOTDIR; fi
builtin unset SHANFLOW_SHELL_INTEGRATION SHANFLOW_USER_ZDOTDIR

if [[ -n ${__shanflow_user_zdotdir+x} ]]; then ZDOTDIR=$__shanflow_user_zdotdir; else builtin unset ZDOTDIR; fi
if [[ -f ${ZDOTDIR:-$HOME}/.zshenv ]]; then builtin source ${ZDOTDIR:-$HOME}/.zshenv; fi
if [[ -n ${ZDOTDIR+x} ]]; then __shanflow_user_zdotdir=$ZDOTDIR; else builtin unset __shanflow_user_zdotdir; fi
ZDOTDIR=$__shanflow_zdotdir
