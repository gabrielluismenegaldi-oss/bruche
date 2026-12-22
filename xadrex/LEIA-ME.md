# Dica de Xadrez pela Tela (v3, sem API)

Marca direto no tabuleiro da tela (imagem do Google, diagrama, problema) o quadrado da peça (verde) e o destino (laranja), com uma seta, usando o Stockfish 19.

## Usar
1. Não precisa de chave nem de conta.
2. Abra a página com o tabuleiro e clique em **Ligar nesta aba** (ou Alt+Shift+X).
3. Arraste um retângulo em volta do tabuleiro. A extensão encaixa a grade das 64 casas sozinha.
4. A seta aparece. Se você abrir outra imagem, ela percebe a mudança e refaz a análise sozinha.

Painel no canto da tela: **⌖ Área** (escolher de novo), **Vez** (trocar quem joga), **⟲** (tabuleiro lido de cabeça para baixo), **↻** (analisar agora), **💬** (explicar), **×** (desligar).
Atalhos: Alt+Shift+X liga/desliga · Alt+Shift+A escolhe a área · Alt+Shift+Z analisa agora.

## Observações
- As peças são reconhecidas por uma rede neural pequena que roda no seu computador; o lance vem do Stockfish. Nada é enviado pela internet.
- Uma imagem não diz de quem é a vez. A extensão usa o destaque do último lance ou o lance que acabou de acontecer; sem isso, supõe que joga quem está embaixo. Use **Vez** para trocar.
- Para estudo. A extensão não funciona nos principais sites de partidas online.
- Stockfish: GPL-3 (engine/Copying.txt). chess.js: BSD-2.
