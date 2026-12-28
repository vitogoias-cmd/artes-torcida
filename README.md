# Artes da torcida: entrega só depois do pagamento

- `index.html`: página que o cliente abre pelo link do pedido.
- `admin.html`: painel para criar, liberar e excluir pedidos.
- `d/`: um arquivo por pedido, criptografado com uma chave que só existe no link do cliente.

O link do arquivo só entra em `d/` depois que o pedido é liberado. Antes disso ele fica apenas no
repositório privado de pedidos.

## No dia a dia
1. No painel, crie o pedido com o título, o valor e o link do Drive.
2. Mande a mensagem pronta para o cliente.
3. Quando o comprovante chegar, confira no app do banco se o dinheiro caiu.
4. Clique em **Liberar**. O botão de baixar aparece na página do cliente.
