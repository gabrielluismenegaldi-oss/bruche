# Dica de Xadrez pela Tela (v3, sem API)

Marca direto no tabuleiro da tela (imagem do Google, diagrama, problema) o quadrado da peça (verde) e o destino (laranja), com uma seta, usando o Stockfish 19.

## Usar
1. Não precisa de chave nem de conta.
2. Abra a página com o tabuleiro e clique em **Ligar nesta aba** (ou Alt+Shift+X).
3. Arraste um retângulo em volta do tabuleiro. A extensão encaixa a grade das 64 casas sozinha.
4. A seta aparece. Se você abrir outra imagem, ela percebe a mudança e refaz a análise sozinha.

Painel no canto da tela: **⌖ Área** (escolher de novo), **⟲** (tabuleiro lido de cabeça para baixo), **↻** ou seta → (mostrar o seu lance agora), **💬** (explicar), **×** (desligar).
Atalhos: Alt+Shift+X liga/desliga · Alt+Shift+A escolhe a área · Alt+Shift+Z analisa agora.

## Observações
- As peças são reconhecidas por uma rede neural pequena que roda no seu computador; o lance vem do Stockfish. Nada é enviado pela internet.
- Marque o rei branco ou o rei preto no painel para dizer quem você é. Sem marcar, a extensão usa a cor que estava embaixo no início. A seta só aparece para você. Na vez do adversário nada é mostrado; se a extensão errar a vez, aperte →.
- Para estudo. A extensão não funciona nos principais sites de partidas online.
- Stockfish: GPL-3 (engine/Copying.txt). chess.js: BSD-2.
