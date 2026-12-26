# VideoDown

Extensão do Firefox que reconhece vídeos pelo endereço da página e os envia para o
`video-down.sh`, que baixa com o `yt-dlp`. A extensão não baixa nada sozinha: ela depende de um
programa instalado no computador.

```
Firefox (extension/)  →  host.py (native messaging)  →  ~/bin/video-down.sh  →  yt-dlp
```

- [Instalação](#instalação)
- [Uso](#uso)
- [Problemas comuns](#problemas-comuns)
- [Desenvolvimento](#desenvolvimento)
- [Publicar no Mozilla Add-ons](#publicar-no-mozilla-add-ons)

## Instalação

O instalador foi feito para o Arch Linux, cujo Firefox aceita extensões sem assinatura nas pastas
do sistema.

| Requisito | Para quê |
|---|---|
| Firefox 128 ou mais novo | Executar a extensão |
| `python3` e systemd | Executar o `host.py`, que usa `systemd-run --user` |
| `zip` | Gerar o pacote no instalador |
| `~/bin/video-down.sh`, executável | Fazer o download. **Não faz parte deste repositório** |
| `yt-dlp` e `ffmpeg` | Usados pelo `video-down.sh` |
| `python-gobject` (opcional) | Aproveitar as configurações da extensão VideoDown do GNOME |

```sh
sudo ./install.sh            # instala ou atualiza
sudo ./install.sh --remove   # remove a extensão e o host
```

Depois, feche e abra o Firefox e aceite a extensão (ou ative em `about:addons`).

O instalador grava o caminho desta pasta no registro do host. Se mover o repositório, rode-o de novo.

## Uso

| Onde | O que faz |
|---|---|
| Notificação | Após 4 s na página do vídeo, oferece o download; clique nela para baixar |
| Ícone na barra de endereço | Aparece nas páginas de vídeo reconhecidas; um clique baixa |
| Botão na barra de ferramentas | Abre o painel da extensão |

No painel:

- **Baixar esta página**: envia a página atual, mesmo que o site não esteja na lista;
- **Baixar de novo (forçar)**: baixa mesmo que o vídeo já tenha sido baixado;
- **Monitorar vídeos abertos**: liga ou desliga as ações automáticas;
- **Padrão** e a lista de sites: definem o modo geral e o de cada site.

| Modo | Efeito |
|---|---|
| Perguntar (padrão) | Mostra a notificação |
| Automático | Baixa sem perguntar, exceto o que já foi baixado, está na fila ou baixando |
| Ignorar | Não faz nada sozinha; o ícone e o botão continuam funcionando |

Sites reconhecidos: YouTube, Vimeo, Dailymotion, X/Twitter, Instagram, TikTok, Facebook, Pornhub,
xHamster e XVideos.

- No X, no Instagram e no Facebook, as ações automáticas só ocorrem se a página tiver um vídeo.
- Cada vídeo é oferecido uma vez por sessão do Firefox.
- Janelas privadas nunca disparam nada sozinhas.
- No modo automático, uma live do YouTube não é distinguida de um vídeo comum: o download pode
  durar até ela acabar.

O destino e os limites de download são configurados no `video-down.sh` (variáveis `VDOWN_*`) ou na
extensão do GNOME.

## Problemas comuns

| Problema | Solução |
|---|---|
| `Host nativo: No such native application video_down` | Rode o `install.sh` de novo |
| `Script não encontrado` | Confira se `~/bin/video-down.sh` existe e é executável, ou o caminho nas configurações da extensão do GNOME |
| A notificação não aparece | O vídeo já foi baixado ou oferecido, o site está em "Ignorar" ou o monitoramento está desligado |
| O vídeo não baixa após "Enviado para a fila" | Veja `~/.vdown/logs/error.log` |

## Desenvolvimento

| Arquivo | Função |
|---|---|
| `extension/manifest.json` | Versão, permissões e ID |
| `extension/sites.js` | Sites reconhecidos; edite aqui para incluir outro |
| `extension/background.js` | Monitoramento das abas, notificações e envio ao host |
| `extension/popup.html`, `popup.js` | Painel |
| `host.py` | Host nativo: recebe a URL e chama o `video-down.sh` |
| `install.sh` | Instala a extensão e registra o host |

Em `~/.local/share/video-down/firefox/`, o diretório original, há symlinks para `extension/`,
`host.py` e `install.sh`.

Para testar sem instalar, abra `about:debugging#/runtime/this-firefox`, clique em **Carregar
extensão temporária** e escolha `extension/manifest.json`. O host precisa estar registrado.

Mudanças no `host.py` valem na próxima chamada. Para mudanças em `extension/`, aumente `version` no
`manifest.json` e rode o `install.sh` de novo.

## Publicar no Mozilla Add-ons

Regras consultadas em 26/12/2026. Confira as
[políticas](https://extensionworkshop.com/documentation/publish/add-on-policies/) antes de enviar.

### 1. Escolha o tipo de distribuição

| | Listada (*On this site*) | Não listada (*On your own*) |
|---|---|---|
| Aparece no AMO | Sim | Não |
| Quem distribui o `.xpi` | Mozilla | Você |
| Atualizações | Automáticas | Manuais, ou por um `update_url` seu no manifesto |
| Assinada pela Mozilla | Sim | Sim |
| Sujeita às políticas | Sim | Sim |

**Recomendado: não listada**, enquanto a extensão depender de um script pessoal. Listada, quem a
instalar pelo AMO só verá erros até configurar o host e o `video-down.sh`.

### 2. Resolva as pendências

O `web-ext lint` passa com 0 erros e 2 avisos (ambos do item 1), mas ele não avalia as políticas.

1. **Declaração de dados (obrigatório).** O manifesto declara `"none"`, mas a extensão envia URLs ao
   `host.py`, e as políticas valem também para dados enviados a programas nativos. O monitoramento
   faz isso sem clique, o que exclui a exceção de consentimento implícito. Declare
   `browsingActivity` e exija o Firefox 140, o primeiro com a tela de consentimento:

   ```json
   "strict_min_version": "140.0",
   "data_collection_permissions": {"required": ["browsingActivity"]}
   ```

   Resta um aviso do lint sobre o Android. Ele não impede o envio e pode ser ignorado, pois a
   extensão só funciona no desktop.

2. **Sites adultos (risco de recusa).** A
   [Política de Uso Aceitável](https://www.mozilla.org/about/legal/acceptable-use/), à qual as
   extensões estão sujeitas, proíbe dar acesso a conteúdo com representação gráfica de sexualidade.
   O mais seguro é retirar Pornhub, xHamster e XVideos do `sites.js` na versão enviada.

3. **Direitos autorais (risco de recusa).** A mesma política proíbe violar direitos autorais. Na
   descrição, diga que a extensão serve para vídeos próprios ou com permissão de download.

4. **Programa externo (listada).** Publique o `video-down.sh` e instruções de instalação que
   funcionem em outros computadores. O revisor também precisa delas para testar.

5. **Licença.** Este repositório ainda não tem uma. Escolha e adicione um arquivo `LICENSE`; a
   versão listada exige informar a licença.

6. **ID.** `video-down@lucas` identifica a extensão e deve ser mantido em todas as versões. Se
   mudar, atualize também `allowed_extensions` no `install.sh`.

### 3. Valide e gere o pacote

Requer Node.js 22 ou mais novo. Na raiz do repositório:

```sh
npx web-ext lint --source-dir extension
npx web-ext build --source-dir extension --overwrite-dest
unzip -l web-ext-artifacts/videodown-*.zip
```

O `manifest.json` deve estar na raiz do `.zip`, e não dentro de uma pasta. Teste o resultado em
`about:debugging` antes de enviar.

### 4. Crie a conta

Entre no [Developer Hub](https://addons.mozilla.org/developers/) com uma conta Mozilla, ative a
autenticação em duas etapas e aceite o acordo de distribuição quando for pedido.

### 5. Envie pelo site

1. Clique em **Submit a New Add-on**.
2. Escolha **On this site** (listada) ou **On your own** (não listada).
3. Envie o `.zip` do passo 3. Erros de validação impedem o envio; avisos, não.
4. Em compatibilidade, marque só **Firefox** (desktop). O host não funciona no Android.
5. Em código-fonte, responda **No**: o código não é minificado nem gerado por ferramentas.
6. Se for não listada, aguarde a assinatura e baixe o `.xpi` em **My Add-ons**. Vá ao passo 7.
7. Se for listada, preencha a página:

| Campo | Sugestão |
|---|---|
| Name | `VideoDown` |
| Summary | `Envia o vídeo da página atual para um script de download no seu computador. Requer instalação de programa externo.` |
| Description | Modelo abaixo |
| Requires payment, non-free services or software, or additional hardware | Desmarcado: as dependências são gratuitas |
| Categories | *Download Management* e *Photos, Music & Videos* |
| Support website | `https://github.com/sistematico/video-download-extension/issues` |
| License | A mesma do arquivo `LICENSE` |
| Privacy policy | Recomendado; modelo abaixo |
| Notes for Reviewers | Modelo abaixo |

Adicione também o ícone (`extension/icons/icon.png`) e capturas de tela na página de edição.

**Descrição:**

```text
O VideoDown reconhece páginas de vídeo e envia o endereço delas para o video-down.sh, um script
que roda no seu computador e baixa o vídeo com o yt-dlp.

REQUER PROGRAMA EXTERNO: sem o host nativo e o script, a extensão não baixa nada. Instruções:
https://github.com/sistematico/video-download-extension

Dados: a extensão envia o endereço da página de vídeo ao programa local. Isso ocorre quando você
clica para baixar e também ao abrir um vídeo com o monitoramento ligado, que é o padrão. Você pode
desligá-lo no painel. O script acessa o site do vídeo para baixá-lo.

Use apenas com vídeos próprios ou que você tenha permissão para baixar.
```

**Política de privacidade:**

```text
O VideoDown envia o endereço de páginas de vídeo a um programa instalado no seu computador, ao
clicar para baixar ou, com o monitoramento ligado, ao abrir um vídeo. O desenvolvedor não recebe
nenhum dado. O programa local acessa o site do vídeo para baixá-lo, pode usar os cookies do
navegador para isso e guarda no computador uma fila e registros de downloads. As preferências da
extensão ficam no próprio Firefox.
```

**Notas para o revisor** (em inglês):

```text
This add-on requires a native messaging host ("video_down") and a download script.
Setup: <link to the instructions, including where to get video-down.sh>

How to test:
1. Install the native host and script as described above.
2. Open a YouTube video and wait 4 seconds: a notification offers the download.
3. Or click the address bar icon, or toolbar button > "Baixar esta página".

Permissions:
- nativeMessaging: sends the video URL to the local host, which runs the download script.
- tabs: reads tab URLs to recognize video pages.
- notifications: offers downloads and reports errors.
- storage: saves the per-site mode.
- x.com, twitter.com, instagram.com, facebook.com: checks whether a post has a <video> element.

The code is not minified or generated. There is no remote code or analytics.
```

8. Clique em **Submit Version**. A extensão pode passar por revisão manual, inclusive depois de
   publicada; acompanhe o e-mail da conta.

### 6. Alternativa: envie pelo terminal

Gere as credenciais em [Manage API Keys](https://addons.mozilla.org/developers/addon/api/key/).
Nunca as coloque no repositório.

```sh
read -r 'WEB_EXT_API_KEY?JWT issuer: '        # sintaxe do zsh
read -rs 'WEB_EXT_API_SECRET?JWT secret: '
export WEB_EXT_API_KEY WEB_EXT_API_SECRET

npx web-ext sign --source-dir extension --channel unlisted
```

O `.xpi` assinado vai para `web-ext-artifacts/`. Para a primeira versão listada, crie um
`amo-metadata.json` (ajuste a licença) e use o canal `listed`:

```json
{
  "categories": ["download-management", "photos-music-videos"],
  "summary": {"pt-BR": "Envia o vídeo da página atual para um script de download no seu computador."},
  "version": {"license": "MIT"}
}
```

```sh
npx web-ext sign --source-dir extension --channel listed --amo-metadata amo-metadata.json
```

### 7. Instale a versão assinada

A versão assinada substitui só a extensão; o host continua necessário. Se usou o `install.sh`,
apague a cópia do sistema e mantenha o host:

```sh
sudo rm '/usr/share/mozilla/extensions/{ec8030f7-c20a-464f-9b0e-13a3a9e97384}/video-down@lucas.xpi'
```

Não use `install.sh --remove` aqui, pois ele remove também o host. Depois, instale o `.xpi` em
`about:addons` → engrenagem → **Instalar de um arquivo**, ou pela página no AMO.

### 8. Publique atualizações

1. Aumente `version` no `manifest.json`. O AMO não aceita um número já enviado.
2. Repita o passo 3.
3. Envie em **My Add-ons** → extensão → **Upload New Version**, ou com `web-ext sign` no mesmo canal.
4. Se mudou permissões ou o uso de dados, atualize a descrição, a política e as notas ao revisor.

### Referências

- [Envio de extensões](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/)
- [Políticas de extensões](https://extensionworkshop.com/documentation/publish/add-on-policies/)
- [Consentimento de dados no Firefox](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/)
- [Assinatura e distribuição](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/)
- [Comandos do `web-ext`](https://extensionworkshop.com/documentation/develop/web-ext-command-reference/)
- [Native messaging](https://developer.mozilla.org/docs/Mozilla/Add-ons/WebExtensions/Native_messaging)
